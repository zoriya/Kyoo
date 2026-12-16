import { t } from "elysia";
import { Collection } from "./collections";
import { Entry } from "./entry";
import { Movie } from "./movie";
import { Serie } from "./serie";

export const Show = t.Union([
	t.Intersect([t.Object({ kind: t.Literal("movie") }), Movie]),
	t.Intersect([
		t.Object({ kind: t.Literal("serie") }),
		Serie,
		t.Object({
			firstEntry: t.Optional(t.Nullable(Entry)),
			nextEntry: t.Optional(t.Nullable(Entry)),
		}),
	]),
	t.Intersect([t.Object({ kind: t.Literal("collection") }), Collection]),
]);
export type Show = typeof Show.static;
