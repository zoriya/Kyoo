import type { QueryIdentifier } from "~/data";
import { Show } from "~/models";

export const availableSorts = [
	"name",
	"startAir",
	"endAir",
	"createdAt",
	"rating",
] as const;
export type SortBy = (typeof availableSorts)[number];
export type SortOrd = "asc" | "desc";

export const browseQuery = ({
	filter,
	sortBy,
	sortOrd,
	search,
	showCollectionItems,
}: {
	filter?: string;
	sortBy?: SortBy;
	sortOrd?: SortOrd;
	search?: string;
	showCollectionItems?: boolean;
}): QueryIdentifier<Show> => ({
	schema: Show,
	cancelPrevious: true,
	path: ["api", "shows"],
	infinite: true,
	params: {
		sort: sortBy
			? `${sortOrd === "desc" ? "-" : ""}${sortBy === "rating" ? "rating:themoviedatabase" : sortBy}`
			: "name",
		filter,
		query: search,
		// The api hides collection members by default; only send the param to opt out.
		ignoreInCollection: showCollectionItems ? false : undefined,
		// for the cards' play button
		with: ["firstEntry", "nextEntry"],
	},
});
