import type { QueryIdentifier } from "~/data";
import { type Entry, HistoryEntry, Show, User } from "~/models";

export const statusTabs = [
	"all",
	"watching",
	"planned",
	"completed",
	"rewatching",
	"dropped",
] as const;

export type WatchlistFilter = (typeof statusTabs)[number];

export const watchlistQuery = (
	slug: string,
	status: WatchlistFilter,
): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "profiles", slug, "watchlist"],
	params: {
		...(status !== "all" ? { filter: `watchStatus eq ${status}` } : {}),
		with: ["request"],
	},
});

export const historyQuery = (slug: string): QueryIdentifier<Entry> => ({
	schema: HistoryEntry,
	infinite: true,
	path: ["api", "profiles", slug, "history"],
});

export const userQuery = (slug: string): QueryIdentifier<User> => ({
	schema: User,
	path: ["auth", "users", slug],
});
