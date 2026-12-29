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
		ignoreInCollection: !showCollectionItems,
		// for the cards' play & request buttons (unavailable shows only appear when searching)
		with: ["firstEntry", "nextEntry", ...(search ? ["request"] : [])],
	},
});
