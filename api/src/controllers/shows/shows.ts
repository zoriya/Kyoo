import { and, isNull } from "drizzle-orm";
import { Elysia, t } from "elysia";
import type { NonEmptyArray } from "elysia/type-system/types";
import { auth } from "~/auth";
import { prefix } from "~/base";
import { shows } from "~/db/schema";
import { KError } from "~/models/error";
import { Show } from "~/models/show";
import {
	AcceptLanguage,
	createPage,
	Filter,
	Page,
	processLanguages,
} from "~/models/utils";
import { desc } from "~/models/utils/descriptions";
import { comment, toQueryStr } from "~/utils";
import {
	collectionRelations,
	getShows,
	movieRelations,
	serieRelations,
	showFilters,
	showRelations,
	showSort,
} from "./logic";

export const showsH = new Elysia({ prefix: "/shows", tags: ["shows"] })
	.model({
		show: Show,
	})
	.use(auth)
	.get(
		"random",
		async ({ status, redirect, query: { filter, ...query }, jwt: { sub } }) => {
			const [show] = await getShows({
				limit: 1,
				sort: {
					tablePk: shows.pk,
					random: { seed: Math.floor(Math.random() * Number.MAX_SAFE_INTEGER) },
					sort: [],
				},
				filter,
				languages: [],
				userId: sub,
			});
			if (!show)
				return status(404, {
					status: 404,
					message: "No show matches the given filter.",
				});

			const kind: Show["kind"] = show.kind;
			const availableRelations = {
				serie: serieRelations,
				movie: movieRelations,
				collection: collectionRelations,
			};

			return redirect(
				`${prefix}/${kind}s/${show.slug}${toQueryStr({
					...query,
					with: query.with.filter((x) => x in availableRelations[kind]),
				})}`,
			);
		},
		{
			detail: {
				description: "Get a random movie/serie/collection",
			},
			query: t.Object(
				{
					filter: t.Optional(Filter({ def: showFilters })),
					with: t.Array(
						t.UnionEnum(Object.keys(showRelations) as NonEmptyArray<string>),
						{
							default: [],
							description: "Include related resources in the response.",
						},
					),
				},
				{ additionalProperties: true },
			),
			response: {
				302: t.Void({
					description: "Redirected to the appropriate get endpoint.",
				}),
				404: {
					...KError,
					description: "No show matches the given filter.",
				},
			},
		},
	)
	.get(
		"",
		async ({
			query: {
				limit,
				after,
				query,
				sort,
				filter,
				ignoreInCollection,
				with: relations,
			},
			headers: { "accept-language": languages, ...headers },
			request: { url },
			jwt: { sub, permissions },
		}) => {
			const langs = processLanguages(languages);

			if (query) ignoreInCollection = false;

			const items = await getShows({
				limit,
				after,
				query,
				sort,
				filter: and(
					ignoreInCollection ? isNull(shows.collectionPk) : undefined,
					filter,
				),
				languages: langs,
				relations,
				userId: sub,
				requestUsers: permissions.includes("users.read"),
			});
			return createPage(items, { url, sort, limit, headers, query });
		},
		{
			detail: { description: "Get all movies/series/collections" },
			query: t.Object({
				sort: showSort,
				filter: t.Optional(Filter({ def: showFilters })),
				query: t.Optional(t.String({ description: desc.query })),
				limit: t.Integer({
					minimum: 1,
					maximum: 250,
					default: 50,
					description: "Max page size.",
				}),
				after: t.Optional(t.String({ description: desc.after })),
				ignoreInCollection: t.Optional(
					t.Boolean({
						description:
							"If a movie or serie is part of collection, don't return it.",
						default: false,
					}),
				),
				with: t.Array(t.UnionEnum(["firstEntry", "nextEntry", "request"]), {
					default: [],
					description: comment`
						Include related resources in the response.
						firstEntry & nextEntry are only for series, request for movies & series.
					`,
				}),
			}),
			headers: t.Object({
				"accept-language": AcceptLanguage({ autoFallback: true }),
			}),
			response: {
				200: Page(Show),
				422: KError,
			},
		},
	);
