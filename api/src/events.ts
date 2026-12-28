import { TypeCompiler } from "@sinclair/typebox/compiler";
import { t } from "elysia";
import type { Transaction } from "./db";
import { Progress } from "./models/history";
import { Resource } from "./models/utils";
import { MovieWatchStatus, SerieWatchStatus } from "./models/watchlist";
import { queueWebhooks } from "./webhooks";
import { broadcastWs, notifyWs } from "./websockets";

const ShowRef = t.Object({
	kind: t.UnionEnum(["movie", "serie"]),
	id: t.String({ format: "uuid" }),
	slug: t.String({ format: "slug" }),
});

export const Event = t.Union([
	t.Object({
		action: t.UnionEnum(["created", "updated", "deleted"]),
		kind: t.UnionEnum(["movie", "serie", "collection"]),
		id: t.String({ format: "uuid" }),
		slug: t.String({ format: "slug" }),
	}),
	t.Object({
		action: t.UnionEnum(["created", "updated", "deleted"]),
		kind: t.Literal("video"),
		id: t.String({ format: "uuid" }),
		path: t.String(),
	}),
	t.Object({
		action: t.UnionEnum(["created", "deleted"]),
		kind: t.Literal("video-link"),
		slug: t.String(),
		show: ShowRef,
		entry: Resource(),
		video: t.Object({
			id: t.String({ format: "uuid" }),
			path: t.String(),
		}),
	}),
	t.Object({
		action: t.UnionEnum(["created", "updated", "deleted"]),
		kind: t.Literal("request"),
		show: ShowRef,
	}),
	t.Object({
		action: t.Literal("updated"),
		kind: t.Literal("image"),
		images: t.Array(t.Object({ id: t.String(), blurhash: t.String() })),
	}),
]);
export type Event = typeof Event.static;
export const EventC = TypeCompiler.Compile(Event);

export const UserEvent = t.Union([
	t.Object({
		action: t.UnionEnum(["created", "updated"]),
		kind: t.Literal("watchstatus"),
		show: ShowRef,
		watchStatus: t.Intersect([SerieWatchStatus, MovieWatchStatus]),
	}),
	t.Object({
		action: t.Literal("deleted"),
		kind: t.Literal("watchstatus"),
		show: ShowRef,
	}),
	t.Object({
		action: t.UnionEnum(["created", "updated"]),
		kind: t.Literal("progress"),
		entry: Resource(),
		show: ShowRef,
		progress: Progress,
	}),
]);
export type UserEvent = typeof UserEvent.static;
export const UserEventC = TypeCompiler.Compile(UserEvent);

export const EventKind = t.UnionEnum([
	...new Set(
		[...Event.anyOf, ...UserEvent.anyOf].flatMap(
			({ properties: { kind } }) =>
				("enum" in kind ? kind.enum : [kind.const]) as string[],
		),
	),
] as [(Event | UserEvent)["kind"], ...(Event | UserEvent)["kind"][]]);
export type EventKind = typeof EventKind.static;

export const broadcast = async (tx: Transaction, events: Event | Event[]) => {
	const evts = [events].flat();
	if (!evts.length) return;
	await broadcastWs(tx, evts);
	await queueWebhooks(tx, evts);
};

export const notify = async (
	tx: Transaction,
	userPk: number,
	events: UserEvent | UserEvent[],
) => {
	const evts = [events].flat();
	if (!evts.length) return;
	await notifyWs(tx, userPk, evts);
	await queueWebhooks(tx, evts, userPk);
};
