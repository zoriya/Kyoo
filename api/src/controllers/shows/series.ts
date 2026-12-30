import { and, eq } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { auth } from "~/auth";
import { prefix } from "~/base";
import { shows } from "~/db/schema";
import { KError } from "~/models/error";
import { madeInAbyss } from "~/models/examples";
import { FullSerie, Serie, SerieTranslation } from "~/models/serie";
import {
	AcceptLanguage,
	createPage,
	Filter,
	isUuid,
	Page,
	processLanguages,
} from "~/models/utils";
import { desc } from "~/models/utils/descriptions";
import { toQueryStr } from "~/utils";
import { getShows, showFilters, showSort } from "./logic";

export const series = new Elysia({ prefix: "/series", tags: ["series"] })
	.model({
		serie: Serie,
		"serie-translation": SerieTranslation,
	})
	.use(auth)
	.get(
		"/:id",
		async ({
			params: { id },
			headers: { "accept-language": languages },
			query: { with: relations },
			jwt: { sub, permissions },
			status,
			set,
		}) => {
			const langs = processLanguages(languages);
			const [ret] = await getShows({
				limit: 1,
				filter: and(
					isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
					eq(shows.kind, "serie"),
				),
				languages: langs,
				fallbackLanguage: langs.includes("*"),
				relations,
				userId: sub,
				requestUsers: permissions.includes("users.read"),
			});
			if (!ret) {
				return status(404, {
					status: 404,
					message: `No serie found with the id or slug: '${id}'.`,
				});
			}
			if (!ret.language) {
				return status(422, {
					status: 422,
					message: "Accept-Language header could not be satisfied.",
				});
			}
			set.headers["content-language"] = ret.language;
			return ret;
		},
		{
			detail: {
				description: "Get a serie by id or slug",
			},
			params: t.Object({
				id: t.String({
					description: "The id or slug of the serie to retrieve.",
					example: madeInAbyss.slug,
				}),
			}),
			query: t.Object({
				with: t.Array(
					t.UnionEnum([
						"translations",
						"collection",
						"studios",
						"firstEntry",
						"nextEntry",
						"request",
					]),
					{
						default: [],
						description: "Include related resources in the response.",
					},
				),
			}),
			headers: t.Object({
				"accept-language": AcceptLanguage(),
			}),
			response: {
				200: { ...FullSerie, description: "Found" },
				404: {
					...KError,
					description: "No movie found with the given id or slug.",
				},
				422: KError,
			},
		},
	)
	.get(
		"random",
		async ({ status, redirect, query: { filter, ...query }, jwt: { sub } }) => {
			const [serie] = await getShows({
				limit: 1,
				sort: {
					tablePk: shows.pk,
					random: { seed: Math.floor(Math.random() * Number.MAX_SAFE_INTEGER) },
					sort: [],
				},
				filter: and(eq(shows.kind, "serie"), filter),
				languages: [],
				userId: sub,
			});
			if (!serie)
				return status(404, {
					status: 404,
					message: "No serie matches the given filter.",
				});
			return redirect(`${prefix}/series/${serie.slug}${toQueryStr(query)}`);
		},
		{
			detail: {
				description: "Get a random serie",
			},
			query: t.Object(
				{
					filter: t.Optional(Filter({ def: showFilters })),
					with: t.Array(
						t.UnionEnum([
							"translations",
							"collection",
							"studios",
							"firstEntry",
							"nextEntry",
							"request",
						]),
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
					description:
						"Redirected to the [/series/{id}](#tag/series/get/api/series/{id}) route.",
				}),
				404: {
					...KError,
					description: "No serie matches the given filter.",
				},
			},
		},
	)
	.get(
		"",
		async ({
			query: { limit, after, query, sort, filter },
			headers: { "accept-language": languages, ...headers },
			request: { url },
			jwt: { sub },
		}) => {
			const langs = processLanguages(languages);
			const items = await getShows({
				limit,
				after,
				query,
				sort,
				filter: and(eq(shows.kind, "serie"), filter),
				languages: langs,
				userId: sub,
			});
			return createPage(items, { url, sort, limit, headers, query });
		},
		{
			detail: { description: "Get all series" },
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
			}),
			headers: t.Object({
				"accept-language": AcceptLanguage({ autoFallback: true }),
			}),
			response: {
				200: Page(Serie),
				422: KError,
			},
		},
	);
