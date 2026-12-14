import { type Column, eq, type SQL, sql } from "drizzle-orm";
import { db } from "~/db";
import {
	entries,
	entryTranslations,
	entryVideoJoin,
	videos,
} from "~/db/schema";
import { conflictUpdateAllExcept, unnest, unnestValues } from "~/db/utils";
import type { SeedEntry as SEntry, SeedExtra as SExtra } from "~/models/entry";
import { KErrorT } from "~/models/error";
import { record } from "~/otel";
import { duplicates } from "~/utils";
import { broadcast } from "~/websockets";
import { enqueueOptImage, flushImageQueue, type ImageTask } from "../images";
import { updateAvailableCount, updateAvailableSince } from "./shows";

type SeedEntry = SEntry & {
	video?: undefined;
};
type SeedExtra = Omit<SExtra, "kind"> & {
	videos?: undefined;
	translations?: undefined;
	kind: "extra";
	extraKind: SExtra["kind"];
};

type EntryI = typeof entries.$inferInsert;
type EntryTransI = typeof entryTranslations.$inferInsert;

const generateSlug = (
	showSlug: string,
	entry: SeedEntry | SeedExtra,
): string => {
	switch (entry.kind) {
		case "episode":
			return `${showSlug}-s${entry.seasonNumber}e${entry.episodeNumber}`;
		case "special":
			return `${showSlug}-sp${entry.number}`;
		case "movie":
			if (entry.slug) return entry.slug;
			return entry.order === 1 ? showSlug : `${showSlug}-${entry.order}`;
		case "extra":
			return entry.slug;
	}
};

export const insertEntries = record(
	"insertEntries",
	async (
		show: {
			pk: number;
			id: string;
			slug: string;
			kind: "movie" | "serie" | "collection";
		},
		items: (SeedEntry | SeedExtra)[],
		onlyExtras = false,
	) => {
		if (!items.length) return [];

		const episodes = items
			.filter(
				(x): x is Extract<SeedEntry, { kind: "episode" }> =>
					x.kind === "episode" && x.seasonNumber > 0,
			)
			.sort((a, b) => a.order - b.order);

		const retEntries = await db.transaction(async (tx) => {
			const imgQueue: ImageTask[] = [];
			const vals: EntryI[] = items.map((seed) => {
				const { translations, videos, video, ...entry } = seed;
				return {
					...entry,
					seasonNumber:
						entry.kind === "episode"
							? entry.seasonNumber
							: entry.kind === "movie" || entry.kind === "special"
								? (
										episodes.findLast((x) => x.order <= entry.order) ??
										episodes[0]
									)?.seasonNumber
								: undefined,
					content: entry.kind !== "extra" ? entry.content : "story",
					showPk: show.pk,
					slug: generateSlug(show.slug, seed),
					thumbnail: enqueueOptImage(imgQueue, {
						url: seed.thumbnail,
						column: entries.thumbnail,
					}),
					episodeNumber:
						entry.kind === "episode"
							? entry.episodeNumber
							: entry.kind === "special"
								? entry.number
								: undefined,
				};
			});
			const dups = duplicates(vals, (x) => x.slug);
			if (dups.length !== 0) {
				throw new KErrorT(
					"Duplicated slug found in entries list. This is not supported",
					{ slugs: dups.map((x) => x.slug) },
				);
			}
			const ret = await tx
				.insert(entries)
				.select(unnestValues(vals, entries))
				.onConflictDoUpdate({
					target: entries.slug,
					set: conflictUpdateAllExcept(entries, [
						"pk",
						"showPk",
						"id",
						"slug",
						"createdAt",
						"availableSince",
					]),
				})
				.returning({ pk: entries.pk, id: entries.id, slug: entries.slug });

			const trans: EntryTransI[] = items.flatMap((seed, i) => {
				if (seed.kind === "extra") {
					return [
						{
							pk: ret[i].pk,
							// yeah we hardcode the language to extra because if we want to support
							// translations one day it won't be awkward
							language: "extra",
							name: seed.name,
							description: null,
							poster: undefined,
						},
					];
				}

				return Object.entries(seed.translations).map(([lang, tr]) => ({
					// assumes ret is ordered like items.
					pk: ret[i].pk,
					language: lang,
					...tr,
					poster:
						seed.kind === "movie"
							? enqueueOptImage(imgQueue, {
									url: (tr as any).poster,
									column: entryTranslations.poster,
								})
							: undefined,
				}));
			});
			await flushImageQueue(tx, imgQueue, 0);
			if (trans.length === 0) return ret;
			await tx
				.insert(entryTranslations)
				.select(unnestValues(trans, entryTranslations))
				.onConflictDoUpdate({
					target: [entryTranslations.pk, entryTranslations.language],
					set: conflictUpdateAllExcept(entryTranslations, ["pk", "language"]),
				});

			return ret;
		});

		const vids = items.flatMap((seed, i) => {
			if (seed.kind === "extra") {
				return {
					videoId: seed.video,
					entryPk: retEntries[i].pk,
					entrySlug: retEntries[i].slug,
					needRendering: false,
				};
			}
			if (!seed.videos) return [];
			return seed.videos.map((x, j) => ({
				videoId: x,
				entryPk: retEntries[i].pk,
				entrySlug: retEntries[i].slug,
				// The first video should not have a rendering.
				needRendering: j !== 0 && seed.videos!.length > 1,
			}));
		});

		if (vids.length === 0) {
			// we have not added videos but we need to update the `entriesCount`
			if (show.kind === "serie" && !onlyExtras)
				await updateAvailableCount(db, [show.pk], true);
			return retEntries.map((x) => ({ id: x.id, slug: x.slug, videos: [] }));
		}

		const retVideos = await db.transaction(async (tx) => {
			const inserted = tx.$with("inserted").as(
				tx
					.insert(entryVideoJoin)
					.select(
						db
							.select({
								entryPk: sql<number>`vids."entryPk"`.as("entry"),
								videoPk: videos.pk,
								slug: computeVideoSlug(
									sql`vids."entrySlug"`,
									sql`vids."needRendering"`,
								),
							})
							.from(
								unnest(vids, "vids", {
									entryPk: "integer",
									entrySlug: "varchar(255)",
									needRendering: "boolean",
									videoId: "uuid",
								}),
							)
							.innerJoin(videos, eq(videos.id, sql`vids."videoId"`)),
					)
					.onConflictDoNothing()
					.returning({
						slug: entryVideoJoin.slug,
						entryPk: entryVideoJoin.entryPk,
						videoPk: entryVideoJoin.videoPk,
					}),
			);
			const ret = await tx
				.with(inserted)
				.select({
					slug: inserted.slug,
					entryPk: inserted.entryPk,
					video: { id: videos.id, path: videos.path },
				})
				.from(inserted)
				.innerJoin(videos, eq(videos.pk, inserted.videoPk));

			if (!onlyExtras)
				await updateAvailableCount(tx, [show.pk], show.kind === "serie");

			await updateAvailableSince(tx, [...new Set(vids.map((x) => x.entryPk))]);
			await broadcast(
				tx,
				ret.map((x) => {
					const entry = retEntries.find((e) => e.pk === x.entryPk)!;
					return {
						action: "created",
						kind: "video-link",
						slug: x.slug,
						entry: { id: entry.id, slug: entry.slug },
						show: {
							id: show.id,
							slug: show.slug,
							kind: show.kind as "movie" | "serie",
						},
						video: x.video,
					};
				}),
			);
			return ret;
		});

		return retEntries.map((entry) => ({
			id: entry.id,
			slug: entry.slug,
			videos: retVideos.filter((x) => x.entryPk === entry.pk),
		}));
	},
);

export function computeVideoSlug(entrySlug: SQL | Column, needsRendering: SQL) {
	return sql<string>`
		concat(
			${entrySlug},
			case when ${videos.part} is not null then ('-p' || ${videos.part}) else '' end,
			case when ${videos.version} <> 1 then ('-v' || ${videos.version}) else '' end,
			case when ${needsRendering} then concat('-', ${videos.rendering}) else '' end
		)
	`.as("slug");
}
