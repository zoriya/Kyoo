import {
	and,
	count,
	countDistinct,
	desc,
	eq,
	exists,
	gt,
	gte,
	isNotNull,
	min,
	ne,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "~/db";
import {
	entries,
	entryVideoJoin,
	profiles,
	requestProfiles,
	requests,
	roles,
	showStudioJoin,
	shows,
	showTranslations,
	staff,
	studios,
	studioTranslations,
	videos,
} from "~/db/schema";
import { watchlist } from "~/db/schema/watchlist";
import {
	coalesce,
	getColumns,
	jsonbAgg,
	jsonbBuildObject,
	jsonbObjectAgg,
	sqlarr,
} from "~/db/utils";
import type { Collection } from "~/models/collections";
import type { Entry } from "~/models/entry";
import { KErrorT } from "~/models/error";
import type { Movie, MovieStatus } from "~/models/movie";
import {
	type Request,
	RequestStatus,
	type ShowRequest,
} from "~/models/request";
import { type Serie, SerieStatus, type SerieTranslation } from "~/models/serie";
import type { Studio } from "~/models/studio";
import type { Profile } from "~/models/user";
import {
	buildRelations,
	type FilterDef,
	Genre,
	keysetPaginate,
	Sort,
	sortToSql,
} from "~/models/utils";
import { opMap } from "~/models/utils/filters/to-sql";
import type { EmbeddedVideo } from "~/models/video";
import { WatchlistStatus } from "~/models/watchlist";
import {
	entryProgressQ,
	entryVideosQ,
	getEntryTransQ,
	mapProgress,
} from "../entries";

export const watchStatusQ = db
	.select({
		...getColumns(watchlist),
		percent: sql<number>`${watchlist.seenCount}`.as("percent"),
	})
	.from(watchlist)
	.innerJoin(profiles, eq(watchlist.profilePk, profiles.pk))
	.where(eq(profiles.id, sql.placeholder("userId")))
	.as("watchstatus");

export const requestQ = db
	.select({
		...getColumns(requests),
		decidedBy: sql<Profile | null>`
			case
				when ${profiles.pk} is null then null
				else ${jsonbBuildObject<Profile>({ id: profiles.id, username: profiles.username })}
			end
		`.as("decided_by"),
		votes: db
			.$count(requestProfiles, eq(requestProfiles.requestPk, requests.pk))
			.as("votes"),
		mine: exists(
			db
				.select()
				.from(requestProfiles)
				.innerJoin(profiles, eq(profiles.pk, requestProfiles.profilePk))
				.where(
					and(
						eq(requestProfiles.requestPk, requests.pk),
						eq(profiles.id, sql.placeholder("userId")),
					),
				),
		)
			.mapWith(Boolean)
			.as("mine"),
	})
	.from(requests)
	.leftJoin(profiles, eq(profiles.pk, requests.decidedBy))
	.as("request");
const requestedAtQ = db
	.select({ createdAt: min(requests.createdAt) })
	.from(requests)
	.where(eq(requests.showPk, shows.pk));
const requestVotesQ = db
	.select({ votes: countDistinct(requestProfiles.profilePk) })
	.from(requestProfiles)
	.innerJoin(requests, eq(requests.pk, requestProfiles.requestPk))
	.where(eq(requests.showPk, shows.pk));

export const showFilters: FilterDef = {
	kind: {
		column: shows.kind,
		type: "enum",
		values: ["serie", "movie", "collection"],
	},
	genres: {
		column: shows.genres,
		type: "enum",
		values: Genre.enum,
		isArray: true,
	},
	status: { column: shows.status, type: "enum", values: SerieStatus.enum },
	runtime: { column: shows.runtime, type: "float" },
	airDate: { column: shows.startAir, type: "date" },
	startAir: { column: shows.startAir, type: "date" },
	endAir: { column: shows.endAir, type: "date" },
	originalLanguage: {
		column: sql`${shows.original}->'language'`,
		type: "string",
	},
	tags: {
		column: sql.raw(`t.${showTranslations.tags.name}`),
		type: "string",
		isArray: true,
	},
	watchStatus: {
		column: watchStatusQ.status,
		type: "enum",
		values: WatchlistStatus.enum,
	},
	score: { column: watchStatusQ.score, type: "int" },
	isAvailable: { column: sql`(${shows.availableCount} > 0)`, type: "bool" },
	rating: {
		column: (source: string) => sql`(${shows.rating}->>${source})::int`,
		type: "int",
	},
	nextRefresh: { column: shows.nextRefresh, type: "date" },
	externalId: {
		// the provider is inlined (not a bind param) so postgres can use the `(external_id -> 'themoviedatabase' -> 0 ->> 'dataId')` indexes (show_tmdb_id...).
		// the filter parser only allows letters in `externalId:xxx`, but we check anyways
		column: (provider: string) => {
			if (!/^[a-zA-Z]+$/.test(provider))
				throw new KErrorT(`Invalid external id provider: '${provider}'.`);
			return sql`(${shows.externalId} -> '${sql.raw(provider)}' -> 0 ->> 'dataId')`;
		},
		type: "string",
	},
	studios: {
		column: db
			.select({ slug: studios.slug })
			.from(showStudioJoin)
			.innerJoin(studios, eq(studios.pk, showStudioJoin.studioPk))
			.where(eq(showStudioJoin.showPk, shows.pk)),
		type: "string",
		isArray: true,
	},
	staff: {
		column: db
			.select({ slug: staff.slug })
			.from(roles)
			.innerJoin(staff, eq(staff.pk, roles.staffPk))
			.where(eq(roles.showPk, shows.pk)),
		type: "string",
		isArray: true,
	},
	requestStatus: {
		column: requests.status,
		type: "enum",
		values: RequestStatus.enum,
		override: (op, value) =>
			exists(
				db
					.select()
					.from(requests)
					.where(
						and(
							eq(requests.showPk, shows.pk),
							opMap[op](requests.status, value as RequestStatus),
						),
					),
			),
	},
	requested: {
		column: exists(
			db
				.select()
				.from(requestProfiles)
				.innerJoin(requests, eq(requests.pk, requestProfiles.requestPk))
				.innerJoin(profiles, eq(profiles.pk, requestProfiles.profilePk))
				.where(
					and(
						eq(requests.showPk, shows.pk),
						eq(profiles.id, sql.placeholder("userId")),
					),
				),
		),
		type: "bool",
	},
};
export const showSort = Sort(
	{
		slug: shows.slug,
		name: {
			sql: sql.raw(`t.${showTranslations.name.name}`),
			isNullable: false,
			accessor: (x) => x.name,
		},
		airDate: shows.startAir,
		startAir: shows.startAir,
		endAir: shows.endAir,
		createdAt: shows.createdAt,
		nextRefresh: shows.nextRefresh,
		watchStatus: {
			sql: watchStatusQ.status,
			isNullable: true,
			accessor: (x: any) => x.watchStatus?.status ?? null,
		},
		score: {
			sql: watchStatusQ.score,
			isNullable: true,
			accessor: (x: any) => x.watchStatus?.score ?? null,
		},
		rating: (source: string) => ({
			sql: sql`(${shows.rating}->>${source})::int`,
			isNullable: true,
			accessor: (x: any) => x.rating?.[source] ?? null,
		}),
		requestedAt: {
			sql: requestedAtQ,
			isNullable: true,
			accessor: (x: any) => x.request?.requestedAt ?? null,
		},
		requestVotes: {
			sql: requestVotesQ,
			isNullable: false,
			accessor: (x: any) => x.request?.votes ?? 0,
		},
	},
	{
		default: ["slug"],
		tablePk: shows.pk,
	},
);

export const showRelations = {
	translations: () => {
		const { pk, language, ...trans } = getColumns(showTranslations);
		return db
			.select({
				json: jsonbObjectAgg(
					language,
					jsonbBuildObject<SerieTranslation>(trans),
				).as("json"),
			})
			.from(showTranslations)
			.where(eq(showTranslations.pk, shows.pk))
			.as("translations");
	},
	collection: ({ languages }: { languages: string[] }) => {
		const collections = alias(shows, "collections");
		const colTrans = alias(showTranslations, "col_trans");
		const transQ = db
			.selectDistinctOn([colTrans.pk])
			.from(colTrans)
			.orderBy(
				colTrans.pk,
				sql`array_position(${sqlarr(languages)}, ${colTrans.language})`,
			)
			.as("t");

		return db
			.select({
				json: jsonbBuildObject<Collection>({
					...getColumns(collections),
					...getColumns(transQ),
				}),
			})
			.from(collections)
			.innerJoin(transQ, eq(collections.pk, transQ.pk))
			.where(eq(collections.pk, shows.collectionPk))
			.as("collection");
	},
	studios: ({ languages }: { languages: string[] }) => {
		const studioTransQ = db
			.select()
			.from(studioTranslations)
			.where(eq(studioTranslations.pk, studios.pk))
			.orderBy(
				sql`array_position(${sqlarr(languages)}, ${studioTranslations.language})`,
			)
			.limit(1)
			.as("t");
		const { pk, language, ...studioTrans } = getColumns(studioTransQ);

		return db
			.select({
				json: coalesce(
					jsonbAgg(
						jsonbBuildObject<Studio>({
							...getColumns(studios),
							...studioTrans,
						}),
					),
					sql`'[]'::jsonb`,
				).as("json"),
			})
			.from(studios)
			.innerJoinLateral(studioTransQ, sql`true`)
			.where(
				exists(
					db
						.select()
						.from(showStudioJoin)
						.where(
							and(
								eq(showStudioJoin.studioPk, studios.pk),
								eq(showStudioJoin.showPk, shows.pk),
							),
						),
				),
			)
			.as("studios");
	},
	// only available for movies
	videos: () => {
		const { guess, createdAt, updatedAt, ...videosCol } = getColumns(videos);
		return db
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
			.innerJoin(entries, eq(entries.showPk, shows.pk))
			.innerJoin(videos, eq(videos.pk, entryVideoJoin.videoPk))
			.where(eq(entryVideoJoin.entryPk, entries.pk))
			.as("videos");
	},
	// only available for series
	firstEntry: ({ languages }: { languages: string[] }) => {
		const transQ = getEntryTransQ(languages);

		return db
			.select({
				firstEntry: jsonbBuildObject<Entry>({
					...getColumns(entries),
					...getColumns(transQ),
					number: entries.episodeNumber,
					videos: entryVideosQ.videos,
					progress: mapProgress({ aliased: false }),
				}).as("firstEntry"),
			})
			.from(entries)
			.innerJoinLateral(transQ, sql`true`)
			.leftJoin(entryProgressQ, eq(entries.pk, entryProgressQ.entryPk))
			.crossJoinLateral(entryVideosQ)
			.where(
				and(
					eq(entries.showPk, shows.pk),
					ne(entries.kind, "extra"),
					isNotNull(entries.availableSince),
				),
			)
			.orderBy(entries.order)
			.limit(1)
			.as("firstEntry");
	},
	nextEntry: ({ languages }: { languages: string[] }) => {
		const transQ = getEntryTransQ(languages);

		return db
			.select({
				nextEntry: jsonbBuildObject<Entry>({
					...getColumns(entries),
					...getColumns(transQ),
					number: entries.episodeNumber,
					videos: entryVideosQ.videos,
					progress: mapProgress({ aliased: false }),
				}).as("nextEntry"),
			})
			.from(entries)
			.innerJoinLateral(transQ, sql`true`)
			.leftJoin(
				entryProgressQ,
				and(
					eq(entries.pk, entryProgressQ.entryPk),
					// ignore progress from before the rewatch
					or(
						ne(watchStatusQ.status, "rewatching"),
						gte(entryProgressQ.playedDate, watchStatusQ.rewatchStartedAt),
					),
				),
			)
			.crossJoinLateral(entryVideosQ)
			.where(eq(watchStatusQ.nextEntry, entries.pk))
			.as("nextEntry");
	},
	// only available for collections
	firstShow: ({ languages }: { languages: string[] }) => {
		const firstShow = alias(shows, "first_show");
		const transQ = db
			.select()
			.from(showTranslations)
			.where(eq(showTranslations.pk, firstShow.pk))
			.orderBy(
				sql`array_position(${sqlarr(languages)}, ${showTranslations.language})`,
			)
			.limit(1)
			.as("first_show_t");
		const entryTransQ = getEntryTransQ(languages);

		const firstEntryQ = db
			.select({
				firstEntry: jsonbBuildObject<Entry>({
					...getColumns(entries),
					...getColumns(entryTransQ),
					number: entries.episodeNumber,
					videos: entryVideosQ.videos,
					progress: mapProgress({ aliased: false }),
				}).as("firstEntry"),
			})
			.from(entries)
			.innerJoinLateral(entryTransQ, sql`true`)
			.leftJoin(entryProgressQ, eq(entries.pk, entryProgressQ.entryPk))
			.crossJoinLateral(entryVideosQ)
			.where(
				and(
					eq(entries.showPk, firstShow.pk),
					ne(entries.kind, "extra"),
					isNotNull(entries.availableSince),
				),
			)
			.orderBy(entries.order)
			.limit(1)
			.as("first_show_entry");

		return db
			.select({
				firstShow: jsonbBuildObject<
					| (Movie & { kind: "movie"; videos: EmbeddedVideo[] })
					| (Serie & { kind: "serie"; firstEntry: Entry | null })
				>({
					...getColumns(firstShow),
					...getColumns(transQ),
					airDate: firstShow.startAir,
					isAvailable: sql<boolean>`${firstShow.availableCount} != 0`,
					watchStatus: sql`
						case
							when ${watchStatusQ.showPk} is null then null
							else (${jsonbBuildObject(getColumns(watchStatusQ))})
						end
					`,
					videos: sql`coalesce(${firstEntryQ.firstEntry}->'videos', '[]'::jsonb)`,
					firstEntry: firstEntryQ.firstEntry,
				}).as("firstShow"),
			})
			.from(firstShow)
			.innerJoinLateral(transQ, sql`true`)
			.leftJoin(watchStatusQ, eq(firstShow.pk, watchStatusQ.showPk))
			.leftJoinLateral(firstEntryQ, sql`true`)
			.where(
				and(
					eq(firstShow.collectionPk, shows.pk),
					ne(firstShow.availableCount, 0),
				),
			)
			.orderBy(firstShow.startAir, firstShow.pk)
			.limit(1)
			.as("firstShow");
	},
	// only available for movies & series
	request: ({ requestUsers }: { requestUsers?: boolean }) => {
		const { pk, showPk, ...requestCols } = getColumns(requestQ);
		return db
			.select({
				json: jsonbBuildObject<ShowRequest>({
					votes: sql`${requestVotesQ}`,
					requestedAt: min(requestQ.createdAt),
					items: jsonbAgg(
						sql<Request>`${jsonbBuildObject<Request>({
							...requestCols,
							...(requestUsers && {
								users: coalesce(
									db
										.select({
											users: jsonbAgg(
												sql`${jsonbBuildObject({
													id: profiles.id,
													username: profiles.username,
													requestedAt: requestProfiles.createdAt,
												})} order by ${requestProfiles.createdAt}`,
											),
										})
										.from(requestProfiles)
										.innerJoin(
											profiles,
											eq(profiles.pk, requestProfiles.profilePk),
										)
										.where(eq(requestProfiles.requestPk, requestQ.pk)),
									sql`'[]'::jsonb`,
								),
							}),
						})} order by ${requestQ.seasonNumber} nulls first`,
					),
				}).as("json"),
			})
			.from(requestQ)
			.where(eq(requestQ.showPk, shows.pk))
			.having(gt(count(), 0))
			.as("request");
	},
};
export const serieRelations = {
	translations: showRelations.translations,
	studios: showRelations.studios,
	firstEntry: showRelations.firstEntry,
	nextEntry: showRelations.nextEntry,
	request: showRelations.request,
};
export const movieRelations = {
	translations: showRelations.translations,
	studios: showRelations.studios,
	videos: showRelations.videos,
	request: showRelations.request,
};
export const collectionRelations = {
	translations: showRelations.translations,
	studios: showRelations.studios,
	firstShow: showRelations.firstShow,
};

export async function getShows({
	after,
	limit,
	query,
	sort,
	filter,
	languages,
	fallbackLanguage = true,
	relations = [],
	userId,
	requestUsers,
}: {
	after?: string;
	limit: number;
	query?: string;
	sort?: Sort;
	filter?: SQL;
	languages: string[];
	fallbackLanguage?: boolean;
	relations?: (keyof typeof showRelations)[];
	userId: string;
	// include the users that requested it in the `request` relation
	requestUsers?: boolean;
}) {
	// the keyset pagination needs the request's values in the response
	if (
		sort?.sort.some((x) => x.sql === requestedAtQ || x.sql === requestVotesQ) &&
		!relations.includes("request")
	)
		throw new KErrorT(
			"Sorting by `requestedAt` or `requestVotes` needs `with=request`.",
		);
	const searchQ = db.$with("show_search").as(
		db
			.select({
				pk: showTranslations.pk,
				similarity:
					sql<number>`max(word_similarity(${query ?? ""}::text, ${showTranslations.name}))`.as(
						"__similarity",
					),
			})
			.from(showTranslations)
			.where(
				query
					? or(
							sql`${showTranslations.name} %> ${query}::text`,
							exists(
								db
									.select()
									.from(sql`unnest(${showTranslations.tags}) as tag`)
									.where(sql`tag %> ${query}::text`),
							),
						)
					: sql`false`,
			)
			.groupBy(showTranslations.pk),
	);

	const transQ = db
		.select()
		.from(showTranslations)
		.where(
			and(
				eq(showTranslations.pk, shows.pk),
				!fallbackLanguage
					? eq(showTranslations.language, sql`any(${sqlarr(languages)})`)
					: undefined,
			),
		)
		.orderBy(
			sql`array_position(${sqlarr(languages)}, ${showTranslations.language})`,
			// ensure a stable sort to prevent future pages to contains the same element again
			showTranslations.language,
		)
		.limit(1)
		.as("t");

	return await db
		.with(searchQ)
		.select({
			...getColumns(shows),
			...getColumns(transQ),

			// movie columns (status is only a typescript hint)
			status: sql<MovieStatus>`${shows.status}`,
			airDate: shows.startAir,
			kind: sql<any>`${shows.kind}`,
			isAvailable: sql<boolean>`${shows.availableCount} != 0`,

			watchStatus: getColumns(watchStatusQ),

			__similarity: searchQ.similarity,

			...buildRelations(relations, showRelations, { languages, requestUsers }),
		})
		.from(shows)
		.leftJoin(watchStatusQ, eq(shows.pk, watchStatusQ.showPk))
		.leftJoin(searchQ, eq(shows.pk, searchQ.pk))
		[
			fallbackLanguage
				? "innerJoinLateral"
				: ("leftJoinLateral" as "innerJoinLateral")
		](transQ, sql`true`)
		.where(
			and(
				filter,
				query ? sql`${searchQ.pk} is not null` : undefined,
				keysetPaginate({
					after,
					sort,
					similarity: query ? searchQ.similarity : undefined,
				}),
			),
		)
		.orderBy(
			...(query ? [desc(searchQ.similarity)] : sortToSql(sort)),
			shows.pk,
		)
		.limit(limit)
		.execute({ userId });
}
