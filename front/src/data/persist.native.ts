import { INVALID } from "@data-client/normalizr";
import {
	type Controller,
	GCPolicy,
	type Manager,
	type Middleware,
	type State,
} from "@data-client/react";
import Constants from "expo-constants";
import { AppState, type NativeEventSubscription } from "react-native";
import { createMMKV, deleteMMKV, existsMMKV } from "react-native-mmkv";

// json is parsed natively, msgpack was decoded in js (10s for the store on tv).
// dates and the symbol of deleted entities are tagged.
const encode = (value: unknown) =>
	JSON.stringify(value, function (key, val) {
		const raw = this[key];
		if (raw instanceof Date) return { $date: raw.getTime() };
		if (raw === INVALID) return { $invalid: true };
		return val;
	});
const decode = (json: string) =>
	JSON.parse(json, (_, val) => {
		if (val === null || typeof val !== "object") return val;
		if ("$date" in val) return new Date(val.$date);
		if ("$invalid" in val) return INVALID;
		return val;
	});

// the store of every account used to be in a single blob
if (existsMMKV("kyoo-data")) deleteMMKV("kyoo-data");

export const storeKey = (account?: { apiUrl: string; id: string }) =>
	`kyoo-data ${account?.apiUrl} ${account?.id}`;

export const removePersistedState = (key: string) => deleteMMKV(key);

export const readPersistedState = (key: string): State<unknown> | undefined => {
	const storage = createMMKV({ id: key });
	// entities are restored as is (zod only parses network responses), the
	// models of another version of the app could have changed.
	const version = `${Constants.expoConfig?.version} json`;
	if (storage.getString("version") !== version) {
		storage.clearAll();
		storage.set("version", version);
	}

	const store = storage.getString("store");
	if (!store) return undefined;
	const state = {
		...(decode(store) as State<unknown>),
		endpoints: {} as Record<string, unknown>,
		meta: {} as Record<string, unknown>,
		entities: {} as Record<string, Record<string, unknown>>,
		entitiesMeta: {} as Record<string, Record<string, unknown>>,
		optimistic: [],
	};
	for (const x of storage.getAllKeys()) {
		const i = x.indexOf(":");
		if (i === -1) continue;
		const [type, pk] = [x.slice(0, i), x.slice(i + 1)];
		const [value, meta] = decode(storage.getString(x)!) as unknown[];
		if (type === "@endpoint") {
			state.endpoints[pk] = value;
			if (meta) state.meta[pk] = meta;
			continue;
		}
		state.entities[type] ??= {};
		state.entities[type][pk] = value;
		if (meta) {
			state.entitiesMeta[type] ??= {};
			state.entitiesMeta[type][pk] = meta;
		}
	}
	return state as State<unknown>;
};

class PersistManager implements Manager {
	storage;
	timer?: ReturnType<typeof setTimeout>;
	controller?: Controller;
	appState?: NativeEventSubscription;
	// encoding everything at once blocks the js thread for a second on tv
	queue: (() => void)[] = [];
	writing?: ReturnType<typeof setTimeout>;

	constructor(
		private key: string,
		// what is in the storage
		private saved: Partial<State<unknown>>,
	) {
		this.storage = createMMKV({ id: key });
	}

	middleware: Middleware = (controller) => {
		this.controller = controller;
		return (next) => async (action) => {
			await next(action);
			clearTimeout(this.timer);
			this.timer = setTimeout(() => this.save(), 5000);
		};
	};

	init() {
		this.appState = AppState.addEventListener("change", (state) => {
			if (state !== "background") return;
			if (this.timer) this.save();
			this.flush();
		});
	}

	write = (budget = 8) => {
		// the account was removed (logout) before we were unmounted
		if (!existsMMKV(this.key)) {
			this.queue = [];
			this.writing = undefined;
			return;
		}
		const end = performance.now() + budget;
		let i = 0;
		while (i < this.queue.length && performance.now() < end) this.queue[i++]();
		this.queue.splice(0, i);
		this.writing = this.queue.length ? setTimeout(this.write, 0) : undefined;
	};

	flush() {
		clearTimeout(this.writing);
		this.write(Number.POSITIVE_INFINITY);
	}

	sync(
		prefix: string,
		items: Record<string, unknown> = {},
		metas: Record<string, any> = {},
		prevItems: Record<string, unknown> = {},
		prevMetas: Record<string, any> = {},
		removes: (() => void)[] = this.queue,
	) {
		if (items === prevItems && metas === prevMetas) return;
		for (const key in prevItems) {
			if (!(key in items))
				removes.push(() => this.storage.remove(prefix + key));
		}
		for (const key in items) {
			if (items[key] === prevItems[key] && metas[key] === prevMetas[key])
				continue;
			// errors hold classes
			const value = [items[key], metas[key]?.error ? undefined : metas[key]];
			this.queue.push(() => this.storage.set(prefix + key, encode(value)));
		}
	}

	save() {
		clearTimeout(this.timer);
		this.timer = undefined;
		const state = this.controller!.getState();
		const prev = this.saved;

		// the app can be killed halfway through the queue, keep the storage
		// loadable: the store first (nothing is read without it), entities before
		// the endpoints that use them, and the other way around for removals.
		if (state.indexes !== prev.indexes || state.lastReset !== prev.lastReset) {
			const store = { indexes: state.indexes, lastReset: state.lastReset };
			this.queue.push(() => this.storage.set("store", encode(store)));
		}
		const entityRemoves: (() => void)[] = [];
		for (const type of Object.keys({ ...prev.entities, ...state.entities })) {
			this.sync(
				`${type}:`,
				state.entities[type],
				state.entitiesMeta[type],
				prev.entities?.[type],
				prev.entitiesMeta?.[type],
				entityRemoves,
			);
		}
		this.sync(
			"@endpoint:",
			state.endpoints,
			state.meta,
			prev.endpoints,
			prev.meta,
		);
		this.queue.push(...entityRemoves);
		this.saved = state;
		if (!this.writing && this.queue.length)
			this.writing = setTimeout(this.write, 0);
	}

	cleanup() {
		this.appState?.remove();
		// unmounted when the account changes, keep its last changes. unless the
		// account was removed (logout), its store is already deleted.
		if (existsMMKV(this.key)) {
			if (this.timer) this.save();
			this.flush();
		}
		clearTimeout(this.timer);
		clearTimeout(this.writing);
	}
}

export const persistManagers = (
	key: string,
	initialState: State<unknown> | undefined,
): Manager[] => [new PersistManager(key, initialState ?? {})];

export const persistGcPolicy = () =>
	new GCPolicy({
		expiresAt: ({ fetchedAt }) => fetchedAt + 30 * 24 * 60 * 60 * 1000,
	});
