import type { ComponentProps } from "react";
import type { Entry } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import type { EntryBox } from "./entry-box";

export * from "./entry-box";
export * from "./entry-line";

export const entryDisplayNumber = (entry: Partial<Entry>) => {
	switch (entry.kind) {
		case "episode":
			if (!entry.seasonNumber) return `SP${entry.episodeNumber}`;
			return `S${entry.seasonNumber}:E${entry.episodeNumber}`;
		case "special":
			return `SP${entry.number}`;
		case "movie":
			return "";
		default:
			return "??";
	}
};

export const entryBadge = (
	entry: Partial<Entry>,
): "movie" | "ova" | "special" | null =>
	entry.kind === "movie"
		? "movie"
		: entry.content === "ova"
			? "ova"
			: entry.kind === "special"
				? "special"
				: null;

export const entryMap = (
	entry: Entry,
	preferOriginal: PreferOriginal,
): Omit<ComponentProps<typeof EntryBox>, "onSelectVideos"> => ({
	id: entry.id,
	kind: entry.kind,
	slug: entry.slug,
	serieSlug: entry.show?.slug ?? null,
	name: entry.show?.name ?? entry.name,
	number:
		entry.kind === "movie"
			? (entry.airDate?.getFullYear().toString() ?? null)
			: entryDisplayNumber(entry),
	description: entry.kind === "movie" ? null : entry.name,
	runtime: entry.runtime,
	thumbnail:
		entry.thumbnail ??
		(entry.show ? showImages(entry.show, preferOriginal).thumbnail : null),
	href: entry.href,
	watchedPercent: entry.progress?.percent ?? 0,
	videos: entry.videos,
	badge: entryBadge(entry),
});
