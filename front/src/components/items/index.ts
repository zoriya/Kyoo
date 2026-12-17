import type { ComponentProps } from "react";
import type { Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { getDisplayDate } from "~/utils";
import { ItemGrid, useItemGridLayout } from "./item-grid";
import { ItemList } from "./item-list";

export const itemMap = (
	item: Show,
	preferOriginal: PreferOriginal,
): ComponentProps<typeof ItemGrid> & ComponentProps<typeof ItemList> => {
	const images = showImages(item, preferOriginal);
	return {
		id: item.id,
		kind: item.kind,
		slug: item.slug,
		name: item.name,
		subtitle: item.kind !== "collection" ? getDisplayDate(item) : null,
		href: item.href,
		playHref: item.kind !== "collection" ? item.playHref : null,
		poster: images.poster,
		banner: images.banner ?? images.thumbnail,
		watchStatus:
			item.kind !== "collection" ? (item.watchStatus?.status ?? null) : null,
		watchPercent:
			item.kind === "movie" ? (item.watchStatus?.percent ?? null) : null,
		availableCount: item.kind === "serie" ? item.availableCount : null,
		seenCount: item.kind === "serie" ? item.watchStatus?.seenCount : null,
	};
};

export { ItemGrid, ItemList, useItemGridLayout };
