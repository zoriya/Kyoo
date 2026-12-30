import {
	and,
	count,
	countDistinct,
	eq,
	exists,
	gt,
	inArray,
	isNotNull,
	isNull,
	lte,
	ne,
	notExists,
	notInArray,
	or,
	type SQLWrapper,
	sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Transaction } from "~/db";
import {
	entries,
	entryVideoJoin,
	requests,
	seasons,
	shows,
	showTranslations,
} from "~/db/schema";
import {
	conflictUpdateAllExcept,
	isUniqueConstraint,
	sqlarr,
} from "~/db/utils";
import { broadcast } from "~/events";
import type { SeedCollection } from "~/models/collections";
import type { SeedMovie } from "~/models/movie";
import type { SeedSerie } from "~/models/serie";
import type { Original } from "~/models/utils";
import { record } from "~/otel";
import { getYear, uniq } from "~/utils";
import { enqueueOptImage, flushImageQueue, type ImageTask } from "../images";

// slug is optional when updating a show via its id.
type Show = Omit<typeof shows.$inferInsert, "slug"> & { slug?: string };
type ShowTrans = typeof showTranslations.$inferInsert;

export const insertShow = record(
	"insertShow",
	async (
		show: Omit<Show, "original" | "backdrop"> & { backdrop?: string | null },
		original: Omit<Original, "poster" | "thumbnail" | "banner" | "logo"> & {
			poster?: string | null;
			thumbnail?: string | null;
			banner?: string | null;
			logo?: string | null;
		},
		translations:
			| SeedMovie["translations"]
			| SeedSerie["translations"]
			| SeedCollection["translations"],
	) => {
		return await db.transaction(async (tx) => {
			const imgQueue: ImageTask[] = [];
			const orig = {
				...original,
				poster: enqueueOptImage(imgQueue, {
					url: original.poster,
					table: shows,
					column: sql`${shows.original}['poster']`,
				}),
				thumbnail: enqueueOptImage(imgQueue, {
					url: original.thumbnail,
					table: shows,
					column: sql`${shows.original}['thumbnail']`,
				}),
				banner: enqueueOptImage(imgQueue, {
					url: original.banner,
					table: shows,
					column: sql`${shows.original}['banner']`,
				}),
				logo: enqueueOptImage(imgQueue, {
					url: original.logo,
					table: shows,
					column: sql`${shows.original}['logo']`,
				}),
			};
			const base = {
				...show,
				genres: uniq(show.genres),
				original: orig,
				backdrop: enqueueOptImage(imgQueue, {
					url: show.backdrop,
					column: shows.backdrop,
				}),
			};
			let ret: Awaited<ReturnType<typeof insertBaseShow>>;
			try {
				ret = show.id
					? await updateBaseShow(tx, { ...base, id: show.id })
					: await insertBaseShow(tx, { ...base, slug: show.slug! });
			} catch (e) {
				if (!isUniqueConstraint(e)) throw e;
				// another show already has one of our external ids (or our new slug when renaming)
				const reason =
					(e as any).cause?.constraint === "kind_slug"
						? ("slug" as const)
						: ("externalId" as const);
				const [duplicate] = await db
					.select({ id: shows.id, slug: shows.slug })
					.from(shows)
					.where(
						and(
							eq(shows.kind, show.kind),
							show.id ? ne(shows.id, show.id) : undefined,
							reason === "slug"
								? eq(shows.slug, show.slug!)
								: or(
										...["themoviedatabase", "tvdb", "imdb"].map((provider) =>
											eq(
												sql`${shows.externalId} -> ${provider}::text -> 0 ->> 'dataId'`,
												show.externalId?.[provider]?.[0]?.dataId ?? null,
											),
										),
									),
						),
					)
					.limit(1);
				return {
					status: 409 as const,
					message:
						reason === "slug"
							? `The slug ${show.slug} is already used by another ${show.kind}.`
							: `A ${show.kind} with the same external ids already exists. Use PUT /${show.kind}s/${duplicate.id} to update it.`,
					details: { ...duplicate, reason },
				};
			}
			if ("status" in ret) return ret;

			const trans: ShowTrans[] = Object.entries(translations).map(
				([lang, tr]) => ({
					pk: ret.pk,
					language: lang,
					...tr,
					latinName: tr.latinName ?? null,
					poster: enqueueOptImage(imgQueue, {
						url: tr.poster,
						column: showTranslations.poster,
					}),
					thumbnail: enqueueOptImage(imgQueue, {
						url: tr.thumbnail,
						column: showTranslations.thumbnail,
					}),
					logo: enqueueOptImage(imgQueue, {
						url: tr.logo,
						column: showTranslations.logo,
					}),
					banner: enqueueOptImage(imgQueue, {
						url: tr.banner,
						column: showTranslations.banner,
					}),
				}),
			);
			await flushImageQueue(tx, imgQueue, 200);
			// translations missing from the new metadata are outdated
			await tx
				.delete(showTranslations)
				.where(
					and(
						eq(showTranslations.pk, ret.pk),
						ne(
							showTranslations.language,
							sql`all(${sqlarr(Object.keys(translations))})`,
						),
					),
				);
			// we can't unnest values here because show translations contains arrays.
			await tx
				.insert(showTranslations)
				.values(trans)
				.onConflictDoUpdate({
					target: [showTranslations.pk, showTranslations.language],
					set: conflictUpdateAllExcept(showTranslations, ["pk", "language"]),
				});
			return ret;
		});
	},
);

async function updateBaseShow(tx: Transaction, show: Show & { id: string }) {
	// postgres < 18 can't return old values, self join to get the previous slug.
	const old = alias(shows, "old");
	const [ret] = await tx
		.update(shows)
		.set(show)
		.from(old)
		.where(
			and(
				eq(shows.kind, show.kind),
				eq(shows.id, show.id),
				eq(old.pk, shows.pk),
			),
		)
		.returning({
			pk: shows.pk,
			kind: shows.kind,
			id: shows.id,
			slug: shows.slug,
			oldSlug: old.slug,
			updated: sql<boolean>`true`.as("updated"),
		});
	if (ret.slug !== ret.oldSlug) {
		// seasons, entries & videos slugs are prefixed by the show's slug, rename them too.
		const rename = (col: SQLWrapper) =>
			sql`${ret.slug} || substr(${col}, char_length(${ret.oldSlug}) + 1)`;
		await tx
			.update(seasons)
			.set({ slug: rename(seasons.slug) })
			.where(
				and(
					eq(seasons.showPk, ret.pk),
					sql`starts_with(${seasons.slug}, ${ret.oldSlug})`,
				),
			);
		await tx
			.update(entries)
			.set({ slug: rename(entries.slug) })
			.where(
				and(
					eq(entries.showPk, ret.pk),
					sql`starts_with(${entries.slug}, ${ret.oldSlug})`,
				),
			);
		await tx
			.update(entryVideoJoin)
			.set({ slug: rename(entryVideoJoin.slug) })
			.from(entries)
			.where(
				and(
					eq(entries.pk, entryVideoJoin.entryPk),
					eq(entries.showPk, ret.pk),
					sql`starts_with(${entryVideoJoin.slug}, ${ret.oldSlug})`,
				),
			);
	}
	return ret;
}

async function insertBaseShow(tx: Transaction, show: Show & { slug: string }) {
	function insert() {
		return tx
			.insert(shows)
			.values(show)
			.onConflictDoNothing({ target: [shows.kind, shows.slug] })
			.returning({
				pk: shows.pk,
				kind: shows.kind,
				id: shows.id,
				slug: shows.slug,
				updated: sql<boolean>`false`.as("updated"),
			});
	}

	let [ret] = await insert();
	if (ret) return ret;

	// the slug is already used. if it's the same show (same air year), the caller should update it instead.
	// otherwise, this is a different show with the same name (ex: dune-1984 vs dune-2021),
	// try to insert adding the year at the end of the slug.
	if (show.startAir && !show.slug.endsWith(`${getYear(show.startAir)}`)) {
		// switch to `on conflict do select` one we switch to pg19
		const [sameYear] = await tx
			.select({ pk: shows.pk })
			.from(shows)
			.where(
				and(
					eq(shows.kind, show.kind),
					eq(shows.slug, show.slug),
					sql`date_part('year', ${shows.startAir}) = ${getYear(show.startAir)}`,
				),
			)
			.limit(1);
		if (!sameYear) {
			show.slug = `${show.slug}-${getYear(show.startAir)}`;
			[ret] = await insert();
			if (ret) return ret;
		}
	}

	// the show already exists, let the caller handle this.
	const [existing] = await tx
		.select({ id: shows.id, slug: shows.slug })
		.from(shows)
		.where(and(eq(shows.kind, show.kind), eq(shows.slug, show.slug)))
		.limit(1);
	return {
		status: 409 as const,
		message: `A ${show.kind} with the slug ${show.slug} and the same air year already exists. Use PUT /${show.kind}s/${existing.id} to update it.`,
		details: { ...existing, reason: "slug" as const },
	};
}

export async function updateAvailableCount(
	tx: Transaction,
	showPks: number[] | SQLWrapper,
	updateEntryCount = false,
) {
	const showPkQ = Array.isArray(showPks) ? sqlarr(showPks) : showPks;
	const items = alias(shows, "items");
	// collections don't have entries, their available count is their number of available items
	const availableItemsQ = sql`${db
		.select({ count: count() })
		.from(items)
		.where(
			and(eq(items.collectionPk, shows.pk), gt(items.availableCount, 0)),
		)}`;
	await tx
		.update(shows)
		.set({
			availableCount: sql`case when ${shows.kind} = 'collection' then ${availableItemsQ} else ${db
				.select({ count: count() })
				.from(entries)
				.where(
					and(
						eq(entries.showPk, shows.pk),
						ne(entries.kind, "extra"),
						exists(
							db
								.select()
								.from(entryVideoJoin)
								.where(eq(entryVideoJoin.entryPk, entries.pk)),
						),
					),
				)} end`,
			...(updateEntryCount && {
				entriesCount: sql`${db
					.select({ count: count() })
					.from(entries)
					.where(
						and(eq(entries.showPk, shows.pk), ne(entries.kind, "extra")),
					)}`,
				seasonsCount: sql`${db
					.select({ count: count() })
					.from(seasons)
					.where(
						and(eq(seasons.showPk, shows.pk), ne(seasons.seasonNumber, 0)),
					)}`,
			}),
		})
		.where(eq(shows.pk, sql`any(${showPkQ})`));
	await tx
		.update(shows)
		.set({ availableCount: availableItemsQ })
		.where(
			inArray(
				shows.pk,
				db
					.select({ pk: items.collectionPk })
					.from(items)
					.where(eq(items.pk, sql`any(${showPkQ})`)),
			),
		);

	// movies & specials are only counted in season 0 (specials), not the season they're played in
	const inSeason = or(
		and(
			eq(entries.kind, "episode"),
			eq(entries.seasonNumber, seasons.seasonNumber),
		),
		and(
			eq(seasons.seasonNumber, 0),
			inArray(entries.kind, ["movie", "special"]),
		),
	);
	await tx
		.update(seasons)
		.set({
			availableCount: sql`${db
				.select({ count: count() })
				.from(entries)
				.where(
					and(
						eq(entries.showPk, seasons.showPk),
						inSeason,
						ne(entries.kind, "extra"),
						exists(
							db
								.select()
								.from(entryVideoJoin)
								.where(eq(entryVideoJoin.entryPk, entries.pk)),
						),
					),
				)}`,
			...(updateEntryCount && {
				entriesCount: sql`${db
					.select({ count: count() })
					.from(entries)
					.where(
						and(
							eq(entries.showPk, seasons.showPk),
							inSeason,
							ne(entries.kind, "extra"),
						),
					)}`,
			}),
		})
		.where(eq(seasons.showPk, sql`any(${showPkQ})`));

	const fulfilled = await tx
		.update(requests)
		.set({ status: "available" })
		.from(shows)
		.where(
			and(
				eq(requests.showPk, shows.pk),
				eq(shows.pk, sql`any(${showPkQ})`),
				notInArray(requests.status, ["denied", "available"]),
				// at least one video & every aired entry of the season (or the movie) has one
				exists(
					db
						.select({ count: count() })
						.from(entries)
						.leftJoin(entryVideoJoin, eq(entryVideoJoin.entryPk, entries.pk))
						.where(
							and(
								eq(entries.showPk, shows.pk),
								or(
									and(isNull(requests.seasonNumber), eq(entries.kind, "movie")),
									and(
										eq(entries.kind, "episode"),
										eq(entries.seasonNumber, requests.seasonNumber),
									),
								),
								or(
									lte(entries.airDate, sql`now()`),
									isNotNull(entryVideoJoin.entryPk),
								),
							),
						)
						.having(
							and(
								gt(countDistinct(entryVideoJoin.entryPk), 0),
								eq(
									countDistinct(entries.pk),
									countDistinct(entryVideoJoin.entryPk),
								),
							),
						),
				),
			),
		)
		.returning({
			id: shows.id,
			slug: shows.slug,
			kind: sql<"movie" | "serie">`${shows.kind}`,
		});
	await broadcast(
		tx,
		fulfilled.map((show) => ({
			action: "updated" as const,
			kind: "request" as const,
			show,
		})),
	);
}

export async function updateAvailableSince(
	tx: Transaction,
	entriesPk: number[],
) {
	return await tx
		.update(entries)
		.set({ availableSince: sql`now()` })
		.where(
			and(
				eq(entries.pk, sql`any(${sqlarr(entriesPk)})`),
				isNull(entries.availableSince),
			),
		);
}

export async function clearAvailableSince(
	tx: Transaction,
	entriesPk: number[],
) {
	return await tx
		.update(entries)
		.set({ availableSince: null })
		.where(
			and(
				eq(entries.pk, sql`any(${sqlarr(entriesPk)})`),
				notExists(
					tx
						.select()
						.from(entryVideoJoin)
						.where(eq(entries.pk, entryVideoJoin.entryPk)),
				),
			),
		)
		.returning({ show: entries.showPk });
}
