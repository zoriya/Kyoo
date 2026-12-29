import type { ComponentProps } from "react";
import type { Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { getDisplayDate } from "~/utils";
import { ItemGrid, useItemGridLayout } from "./item-grid";

export const itemMap = (
	item: Show,
	preferOriginal: PreferOriginal,
): ComponentProps<typeof ItemGrid> => {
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
		watchStatus:
			item.kind !== "collection" ? (item.watchStatus?.status ?? null) : null,
		watchPercent:
			item.kind === "movie" ? (item.watchStatus?.percent ?? null) : null,
		availableCount: item.kind === "serie" ? item.availableCount : null,
		seasonsCount: item.kind === "serie" ? item.seasonsCount : null,
		seenCount: item.kind === "serie" ? item.watchStatus?.seenCount : null,
		isAvailable: item.kind === "collection" || item.isAvailable,
		request: item.kind !== "collection" ? item.request : undefined,
	};
};

export { ItemGrid, useItemGridLayout };
