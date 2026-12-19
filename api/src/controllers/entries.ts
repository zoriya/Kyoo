import {
	and,
	desc,
	eq,
	inArray,
	isNotNull,
	ne,
	not,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import { Elysia, t } from "elysia";
import { auth } from "~/auth";
import { db } from "~/db";
import {
	entries,
	entryTranslations,
	entryVideoJoin,
	history,
	profiles,
	seasons,
	shows,
	showTranslations,
	videos,
} from "~/db/schema";
import {
	coalesce,
	getColumns,
	jsonbAgg,
	jsonbBuildObject,
	jsonbObjectAgg,
	sqlarr,
} from "~/db/utils";
import {
	Entry,
	type EntryKind,
	type EntryTranslation,
	Episode,
	Extra,
	ExtraType,
	MovieEntry,
	Special,
} from "~/models/entry";
import { EntryContent } from "~/models/entry/base-entry";
import { KError } from "~/models/error";
import { madeInAbyss } from "~/models/examples";
import { Season } from "~/models/season";
import { Show } from "~/models/show";
import {
	AcceptLanguage,
	buildRelations,
	createPage,
	Filter,
	type FilterDef,
	isUuid,
	keysetPaginate,
	Page,
	processLanguages,
	Sort,
	sortToSql,
} from "~/models/utils";
import { desc as description } from "~/models/utils/descriptions";
import type { EmbeddedVideo } from "~/models/video";
import { comment } from "~/utils";
import { getSeasons } from "./seasons";
import { watchStatusQ } from "./shows/logic";

export const entryProgressQ = db
	.selectDistinctOn([history.entryPk], {
		percent: history.percent,
		time: history.time,
		entryPk: history.entryPk,
		playedDate: history.playedDate,
		videoId: videos.id,
		external: history.external,
	})
	.from(history)
	.leftJoin(videos, eq(history.videoPk, videos.pk))
	.innerJoin(profiles, eq(history.profilePk, profiles.pk))
	.where(eq(profiles.id, sql.placeholder("userId")))
	.orderBy(history.entryPk, desc(history.playedDate))
	.as("progress");

export const entryFilters: FilterDef = {
	kind: {
		column: entries.kind,
		type: "enum",
		values: ["episode", "movie", "special"],
	},
	seasonNumber: {
		column: entries.seasonNumber,
		type: "int",
		// season 0 (specials) also holds every movie & special
		override: (op, value) => {
			if (value !== 0 || (op !== "eq" && op !== "ne")) return undefined;
			const specials = or(
				eq(entries.seasonNumber, 0),
				inArray(entries.kind, ["movie", "special"]),
			)!;
			return op === "eq" ? specials : not(specials);
		},
	},
	episodeNumber: { column: entries.episodeNumber, type: "int" },
	number: { column: entries.episodeNumber, type: "int" },
	order: { column: entries.order, type: "float" },
	runtime: { column: entries.runtime, type: "float" },
	airDate: { column: entries.airDate, type: "date" },
	content: { column: entries.content, type: "enum", values: EntryContent.enum },
	playedDate: { column: entryProgressQ.playedDate, type: "date" },
	isAvailable: { column: isNotNull(entries.availableSince), type: "bool" },
};

const extraFilters: FilterDef = {
	kind: { column: entries.extraKind, type: "enum", values: ExtraType.enum },
	runtime: { column: entries.runtime, type: "float" },
	playedDate: { column: entryProgressQ.playedDate, type: "date" },
};

export const entrySort = Sort(
	{
		order: entries.order,
		seasonNumber: entries.seasonNumber,
		episodeNumber: entries.episodeNumber,
		number: entries.episodeNumber,
		airDate: entries.airDate,
		playedDate: {
			sql: entryProgressQ.playedDate,
			isNullable: true,
			accessor: (x: any) => x.progress?.playedDate ?? null,
		},
	},
	{
		default: ["order"],
		tablePk: entries.pk,
	},
);

const extraSort = Sort(
	{
		slug: entries.slug,
		name: entryTranslations.name,
		runtime: entries.runtime,
		createdAt: entries.createdAt,
		playedDate: {
			sql: entryProgressQ.playedDate,
			isNullable: true,
			accessor: (x: any) => x.progress?.playedDate ?? null,
		},
	},
	{
		default: ["slug"],
		tablePk: entries.pk,
	},
);

const newsSort: Sort = {
	tablePk: entries.pk,
	sort: [
		{
			sql: entries.availableSince,
			// in the news query we already filter nulls out
			isNullable: false,
			accessor: (x) => x.availableSince,
			desc: true,
		},
	],
};

export const entryRelations = {
	translations: () => {
		const { pk, language, ...trans } = getColumns(entryTranslations);
		return db
			.select({
				json: jsonbObjectAgg(
					language,
					jsonbBuildObject<EntryTranslation>(trans),
				).as("json"),
			})
			.from(entryTranslations)
			.where(eq(entryTranslations.pk, entries.pk))
			.as("translations");
	},
	show: ({ languages }: { languages: string[] }) => {
		const transQ = db
			.selectDistinctOn([showTranslations.pk])
			.from(showTranslations)
			.orderBy(
				showTranslations.pk,
				sql`array_position(${sqlarr(languages)}, ${showTranslations.language})`,
			)
			.as("t");

		const watchStatus = sql`
			case
				when ${watchStatusQ.showPk} is null then null
				else (${jsonbBuildObject(getColumns(watchStatusQ))})
			end
		`;

		return db
			.select({
				json: jsonbBuildObject<Show>({
					...getColumns(shows),
					airDate: shows.startAir,
					isAvailable: sql<boolean>`${shows.availableCount} != 0`,
					...getColumns(transQ),

					watchStatus,
				}).as("json"),
			})
			.from(shows)
			.innerJoin(transQ, eq(shows.pk, transQ.pk))
			.leftJoin(watchStatusQ, eq(shows.pk, watchStatusQ.showPk))
			.where(eq(shows.pk, entries.showPk))
			.as("entry_show");
	},
};

const { guess, createdAt, updatedAt, ...videosCol } = getColumns(videos);
export const entryVideosQ = db
	.select({
		videos: coalesce(
			jsonbAgg(
				jsonbBuildObject<EmbeddedVideo>({
					slug: entryVideoJoin.slug,
					...videosCol,
				}),
			),
			sql`'[]'::jsonb`,
		).as("videos"),
	})
	.from(entryVideoJoin)
	.where(eq(entryVideoJoin.entryPk, entries.pk))
	.leftJoin(videos, eq(videos.pk, entryVideoJoin.videoPk))
	.as("videos");

// needs to be joined laterally: postgres can't push the join condition
// in a `distinct on` subquery, that would sort the whole translations table.
export const getEntryTransQ = (languages: string[]) => {
	return db
		.select()
		.from(entryTranslations)
		.where(eq(entryTranslations.pk, entries.pk))
		.orderBy(
			sql`array_position(${sqlarr(languages)}, ${entryTranslations.language})`,
		)
		.limit(1)
		.as("entry_t");
};

export const mapProgress = ({ aliased }: { aliased: boolean }) => {
	const { time, percent, playedDate, videoId } = getColumns(entryProgressQ);
	const ret = {
		time: coalesce(time, sql<number>`0`),
		percent: coalesce(percent, sql<number>`0`),
		playedDate: sql<Date>`${playedDate}`,
		videoId: sql<string>`${videoId}`,
	};
	if (!aliased) return ret;
	return Object.fromEntries(
		Object.entries(ret).map(([k, v]) => [k, v.as(k)]),
	) as unknown as typeof ret;
};

export async function getEntries({
	after,
	limit,
	query,
	sort,
	filter,
	languages,
	userId,
	progressQ = entryProgressQ,
	relations = [],
}: {
	after: string | undefined;
	limit: number;
	query: string | undefined;
	sort: Sort;
	filter: SQL | undefined;
	languages: string[];
	userId: string;
	progressQ?: typeof entryProgressQ;
	relations?: (keyof typeof entryRelations)[];
}): Promise<(Entry | Extra)[]> {
	const transQ = getEntryTransQ(languages);

	const {
		kind,
		externalId,
		order,
		seasonNumber,
		episodeNumber,
		extraKind,
		...entryCol
	} = getColumns(entries);
	const similarity = query
		? sql`word_similarity(${query}::text, concat(${entries.episodeNumber}, ' ', ${transQ.name}))`
		: undefined;
	return await db
		.select({
			...entryCol,
			...getColumns(transQ),
			videos: entryVideosQ.videos,
			progress: mapProgress({ aliased: true }),
			// specials don't have an `episodeNumber` but a `number` field.
			number: sql<number>`${episodeNumber}`,

			// merge `extraKind` into `kind`
			kind: sql<EntryKind>`case when ${kind} = 'extra' then ${extraKind} else ${kind}::text end`.as(
				"kind",
			),

			// assign more restrained types to make typescript happy.
			externalId: sql<any>`${externalId}`,
			order: sql<number>`${order}`,
			seasonNumber: sql<number>`${seasonNumber}`,
			episodeNumber: sql<number>`${episodeNumber}`,
			name: sql<string>`${transQ.name}`,

			__similarity: similarity?.as("__similarity") ?? sql`false`,

			...buildRelations(relations, entryRelations, { languages }),
		})
		.from(entries)
		.leftJoinLateral(transQ, sql`true`)
		.crossJoinLateral(entryVideosQ)
		.leftJoin(progressQ, eq(entries.pk, progressQ.entryPk))
		.where(
			and(
				filter,
				query
					? sql`concat(${entries.episodeNumber}, ' ', ${transQ.name}) %> ${query}::text`
					: undefined,
				keysetPaginate({ after, sort, similarity }),
			),
		)
		.orderBy(
			...(query ? [desc(sql`__similarity`)] : sortToSql(sort)),
			entries.pk,
		)
		.limit(limit)
		.execute({ userId });
}

export const entriesH = new Elysia({ tags: ["series"] })
	.model({
		episode: Episode,
		movie_entry: MovieEntry,
		special: Special,
		extra: Extra,
		error: t.Object({}),
	})
	.model((models) => ({
		...models,
		entry: t.Union([models.episode, models.movie_entry, models.special]),
	}))
	.use(auth)
	.get(
		"/series/:id/entries",
		async ({
			params: { id },
			query: { limit, after, query, sort, filter, includeSeasons },
			headers: { "accept-language": languages, ...headers },
			request: { url },
			jwt: { sub },
			status,
		}) => {
			const [serie] = await db
				.select({ pk: shows.pk })
				.from(shows)
				.where(
					and(
						eq(shows.kind, "serie"),
						isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
					),
				)
				.limit(1);

			if (!serie) {
				return status(404, {
					status: 404,
					message: `No serie with the id or slug: '${id}'.`,
				});
			}

			const langs = processLanguages(languages);
			let items = (await getEntries({
				limit,
				after,
				query,
				sort,
				filter: and(
					eq(entries.showPk, serie.pk),
					ne(entries.kind, "extra"),
					filter,
				),
				languages: langs,
				userId: sub,
			})) as (Entry | ({ kind: "season" } & Season))[];

			if (includeSeasons) {
				const s = await getSeasons({
					limit:
						Math.max(
							...items.map((x) => (x.kind === "episode" ? x.seasonNumber : 0)),
						) + 1,
					filter: eq(seasons.showPk, serie.pk),
					languages: langs,
				});
				items = items.flatMap((ep) => {
					if (ep.kind !== "episode" || ep.episodeNumber !== 1) return [ep];
					const marker = {
						kind: "season" as const,
						...s.find((x) => x.seasonNumber === ep.seasonNumber)!,
					};
					// the marker should stay before the episode once a reversed page is flipped
					return sort.sort[0]?.desc ? [ep, marker] : [marker, ep];
				});
			}

			return createPage(items, { url, sort, limit, headers, query });
		},
		{
			detail: { description: "Get entries of a serie" },
			params: t.Object({
				id: t.String({
					description: "The id or slug of the serie.",
					example: madeInAbyss.slug,
				}),
			}),
			query: t.Object({
				sort: entrySort,
				filter: t.Optional(Filter({ def: entryFilters })),
				query: t.Optional(t.String({ description: description.query })),
				limit: t.Integer({
					minimum: 1,
					maximum: 250,
					default: 50,
					description: "Max page size.",
				}),
				after: t.Optional(t.String({ description: description.after })),
				includeSeasons: t.Optional(
					t.Boolean({
						descrption: comment`
						Include seasons as separator items in the items list. Example:

						[
							{ kind: "episode", seasonNumber: 1, episodeNumber: 10 },
							{ kind: "season", seasonNumber: 2 },
							{ kind: "episode", seasonNumber: 2, episodeNumber: 1 },
						]
						`,
						default: false,
					}),
				),
			}),
			headers: t.Object({
				"accept-language": AcceptLanguage({ autoFallback: true }),
			}),
			response: {
				200: Page(
					t.Union([
						Entry,
						t.Composite([t.Object({ kind: t.Literal("season") }), Season]),
					]),
				),
				404: {
					...KError,
					description: "No serie found with the given id or slug.",
				},
				422: KError,
			},
		},
	)
	.get(
		"/series/:id/extras",
		async ({
			params: { id },
			query: { limit, after, query, sort, filter },
			request: { url },
			headers,
			jwt: { sub },
			status,
		}) => {
			const [serie] = await db
				.select({ pk: shows.pk })
				.from(shows)
				.where(
					and(
						eq(shows.kind, "serie"),
						isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
					),
				)
				.limit(1);

			if (!serie) {
				return status(404, {
					status: 404,
					message: `No serie with the id or slug: '${id}'.`,
				});
			}

			const items = (await getEntries({
				limit,
				after,
				query,
				sort: sort,
				filter: and(
					eq(entries.showPk, serie.pk),
					eq(entries.kind, "extra"),
					filter,
				),
				languages: ["extra"],
				userId: sub,
			})) as Extra[];

			return createPage(items, { url, sort, limit, headers, query });
		},
		{
			detail: { description: "Get extras of a serie" },
			params: t.Object({
				id: t.String({
					description: "The id or slug of the serie.",
					example: madeInAbyss.slug,
				}),
			}),
			query: t.Object({
				sort: extraSort,
				filter: t.Optional(Filter({ def: extraFilters })),
				query: t.Optional(t.String({ description: description.query })),
				limit: t.Integer({
					minimum: 1,
					maximum: 250,
					default: 50,
					description: "Max page size.",
				}),
				after: t.Optional(t.String({ description: description.after })),
			}),
			response: {
				200: Page(Extra),
				404: {
					...KError,
					description: "No serie found with the given id or slug.",
				},
				422: KError,
			},
		},
	)
	.get(
		"/news",
		async ({
			query: { limit, after, query, filter },
			request: { url },
			headers: { "accept-language": languages, ...headers },
			jwt: { sub },
		}) => {
			const sort = newsSort;
			const langs = processLanguages(languages);
			const items = (await getEntries({
				limit,
				after,
				query,
				sort,
				filter: and(
					isNotNull(entries.availableSince),
					ne(entries.kind, "extra"),
					filter,
				),
				languages: langs,
				userId: sub,
				relations: ["show"],
			})) as (Entry & { show: Show })[];

			return createPage(items, { url, sort, limit, headers, query });
		},
		{
			detail: { description: "Get new movies/episodes added recently." },
			headers: t.Object({
				"accept-language": AcceptLanguage({ autoFallback: true }),
			}),
			query: t.Object({
				filter: t.Optional(Filter({ def: entryFilters })),
				query: t.Optional(t.String({ description: description.query })),
				limit: t.Integer({
					minimum: 1,
					maximum: 250,
					default: 50,
					description: "Max page size.",
				}),
				after: t.Optional(t.String({ description: description.after })),
			}),
			response: {
				200: Page(t.Intersect([Entry, t.Object({ show: Show })])),
				422: KError,
			},
			tags: ["shows"],
		},
	);
