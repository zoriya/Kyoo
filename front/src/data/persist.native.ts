import { INVALID } from "@data-client/normalizr";
import {
	type Controller,
	GCPolicy,
	type Manager,
	type Middleware,
	type State,
} from "@data-client/react";
import { Decoder, Encoder, ExtensionCodec } from "@msgpack/msgpack";
import Constants from "expo-constants";
import { AppState, type NativeEventSubscription } from "react-native";
import { createMMKV, deleteMMKV, existsMMKV } from "react-native-mmkv";

// msgpack keeps dates, but not the symbol of deleted entities
const extensionCodec = new ExtensionCodec();
extensionCodec.register({
	type: 0,
	encode: (x) => (x === INVALID ? new Uint8Array() : null),
	decode: () => INVALID,
});
const encoder = new Encoder({ extensionCodec, ignoreUndefined: true });
const decoder = new Decoder({ extensionCodec });

// the store of every account used to be in a single blob
if (existsMMKV("kyoo-data")) deleteMMKV("kyoo-data");

export const storeKey = (account?: { apiUrl: string; id: string }) =>
	`kyoo-data ${account?.apiUrl} ${account?.id}`;

export const removePersistedState = (key: string) => deleteMMKV(key);

export const readPersistedState = (key: string): State<unknown> | undefined => {
	const storage = createMMKV({ id: key });
	// entities are restored as is (zod only parses network responses), the
	// models of another version of the app could have changed.
	const version = Constants.expoConfig?.version ?? "";
	if (storage.getString("version") !== version) {
		storage.clearAll();
		storage.set("version", version);
	}

	const store = storage.getBuffer("store");
	if (!store) return undefined;
	const state = {
		...(decoder.decode(store) as State<unknown>),
		entities: {} as Record<string, Record<string, unknown>>,
		entitiesMeta: {} as Record<string, Record<string, unknown>>,
		optimistic: [],
	};
	for (const x of storage.getAllKeys()) {
		const i = x.indexOf(":");
		if (i === -1) continue;
		const [type, pk] = [x.slice(0, i), x.slice(i + 1)];
		const [entity, meta] = decoder.decode(storage.getBuffer(x)!) as unknown[];
		state.entities[type] ??= {};
		state.entities[type][pk] = entity;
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
			if (state === "background" && this.timer) this.save();
		});
	}

	save() {
		clearTimeout(this.timer);
		this.timer = undefined;
		const state = this.controller!.getState();
		const prev = this.saved;

		for (const type of Object.keys({ ...prev.entities, ...state.entities })) {
			const entities = state.entities[type] ?? {};
			const metas = state.entitiesMeta[type] ?? {};
			const prevEntities = prev.entities?.[type] ?? {};
			const prevMetas = prev.entitiesMeta?.[type] ?? {};
			if (entities === prevEntities && metas === prevMetas) continue;
			for (const pk in prevEntities) {
				if (!(pk in entities)) this.storage.remove(`${type}:${pk}`);
			}
			for (const pk in entities) {
				if (entities[pk] === prevEntities[pk] && metas[pk] === prevMetas[pk])
					continue;
				this.storage.set(
					`${type}:${pk}`,
					encoder.encode([entities[pk], metas[pk]]).buffer,
				);
			}
		}
		if (
			state.endpoints !== prev.endpoints ||
			state.meta !== prev.meta ||
			state.indexes !== prev.indexes
		) {
			const store = encoder.encode({
				endpoints: state.endpoints,
				// errors hold classes
				meta: Object.fromEntries(
					Object.entries(state.meta).filter(([, x]) => !x.error),
				),
				indexes: state.indexes,
				lastReset: state.lastReset,
			});
			this.storage.set("store", store.buffer);
		}
		this.saved = state;
	}

	cleanup() {
		this.appState?.remove();
		// unmounted when the account changes, keep its last changes. unless the
		// account was removed (logout), its store is already deleted.
		if (this.timer && existsMMKV(this.key)) this.save();
		clearTimeout(this.timer);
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
