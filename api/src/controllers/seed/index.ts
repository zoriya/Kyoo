import { and, eq } from "drizzle-orm";
import Elysia, { t } from "elysia";
import { db } from "~/db";
import { shows } from "~/db/schema";
import { broadcast } from "~/events";
import { SeedCollection } from "~/models/collections";
import { KError } from "~/models/error";
import { SeedMovie } from "~/models/movie";
import { SeedSerie } from "~/models/serie";
import { isUuid, Resource } from "~/models/utils";
import { comment } from "~/utils";
import { seedCollection } from "./collections";
import { updateAvailableCount } from "./insert/shows";
import { SeedMovieResponse, seedMovie } from "./movies";
import { SeedSerieResponse, seedSerie } from "./series";

const ShowConflict = t.Composite([
	t.Omit(KError, ["details"]),
	t.Object({
		details: t.Object({
			id: t.String({ format: "uuid" }),
			slug: t.String({ format: "slug" }),
			reason: t.UnionEnum(["externalId", "slug"], {
				description: comment`
					externalId: this show has the same external ids, this is the same show.
					slug: this show has the same slug (and the same air year when creating). It might be a different show with the same name.
				`,
			}),
		}),
	}),
]);

export const seed = new Elysia()
	.model({
		"seed-movie": SeedMovie,
		"seed-movie-response": SeedMovieResponse,
		"seed-serie": SeedSerie,
		"seed-serie-response": SeedSerieResponse,
	})
	.post(
		"/movies",
		async ({ body, status }) => {
			const ret = await seedMovie(body);
			if ("status" in ret) return status(ret.status, ret as any);
			// @ts-expect-error idk why
			return status(201, ret);
		},
		{
			detail: {
				tags: ["movies"],
				description:
					"Create a movie & all related metadata. Can also link videos. Existing movies are never updated, use `PUT /movies/{id}` for that.",
			},
			body: SeedMovie,
			response: {
				201: { ...SeedMovieResponse, description: "Created a new movie." },
				409: {
					...ShowConflict,
					description: comment`
						A movie with the same external ids (or the same slug & air year) already exists, \`details\` contains its id, slug & which one conflicted.
						Use \`PUT /movies/{id}\` to update it.
					`,
				},
				422: KError,
			},
		},
	)
	.put(
		"/movies/:id",
		async ({ params: { id }, body, status }) => {
			const [existing] = await db
				.select({ pk: shows.pk })
				.from(shows)
				.where(and(eq(shows.kind, "movie"), eq(shows.id, id)))
				.limit(1);
			if (!existing) {
				return status(404, {
					status: 404,
					message: "No movie found with the given id.",
				});
			}
			const ret = await seedMovie(body, id);
			if ("status" in ret) return status(ret.status, ret as any);
			return ret;
		},
		{
			detail: {
				tags: ["movies"],
				description: "Update an existing movie & all related metadata.",
			},
			params: t.Object({
				id: t.String({
					format: "uuid",
					description: "The id of the movie to update.",
				}),
			}),
			body: t.Composite([
				t.Omit(SeedMovie, ["slug"]),
				t.Object({
					slug: t.Optional(
						t.String({
							format: "slug",
							description:
								"Rename the movie. Leave it unset to keep the current slug.",
						}),
					),
				}),
			]),
			response: {
				200: SeedMovieResponse,
				404: {
					...KError,
					description: "No movie found with the given id.",
				},
				409: {
					...ShowConflict,
					description: comment`
						Another movie with the same external ids or the new slug already exists, \`details\` contains its id, slug & which one conflicted.
					`,
				},
				422: KError,
			},
		},
	)
	.post(
		"/series",
		async ({ body, status }) => {
			const ret = await seedSerie(body);
			if ("status" in ret) return status(ret.status, ret as any);
			// @ts-expect-error idk why
			return status(201, ret);
		},
		{
			detail: {
				tags: ["series"],
				description:
					"Create a series & all related metadata. Can also link videos.",
			},
			body: SeedSerie,
			response: {
				201: { ...SeedSerieResponse, description: "Created a new serie." },
				409: {
					...ShowConflict,
					description: comment`
						A serie with the same external ids (or the same slug & air year) already exists, \`details\` contains its id, slug & which one conflicted.
						Use \`PUT /series/{id}\` to update it.
					`,
				},
				422: KError,
			},
		},
	)
	.put(
		"/series/:id",
		async ({ params: { id }, body, status }) => {
			const [existing] = await db
				.select({ pk: shows.pk })
				.from(shows)
				.where(and(eq(shows.kind, "serie"), eq(shows.id, id)))
				.limit(1);
			if (!existing) {
				return status(404, {
					status: 404,
					message: "No serie found with the given id.",
				});
			}
			const ret = await seedSerie(body, id);
			if ("status" in ret) return status(ret.status, ret as any);
			return ret;
		},
		{
			detail: {
				tags: ["series"],
				description: "Update an existing serie & all related metadata.",
			},
			params: t.Object({
				id: t.String({
					format: "uuid",
					description: "The id of the serie to update.",
				}),
			}),
			body: t.Composite([
				t.Omit(SeedSerie, ["slug"]),
				t.Object({
					slug: t.Optional(
						t.String({
							format: "slug",
							description:
								"Rename the serie. Leave it unset to keep the current slug.",
						}),
					),
				}),
			]),
			response: {
				200: SeedSerieResponse,
				404: {
					...KError,
					description: "No serie found with the given id.",
				},
				409: {
					...ShowConflict,
					description: comment`
						Another serie with the same external ids or the new slug already exists, \`details\` contains its id, slug & which one conflicted.
					`,
				},
				422: KError,
			},
		},
	)
	.put(
		"/collections/:id",
		async ({ params: { id }, body, status }) => {
			const [existing] = await db
				.select({ id: shows.id, endAir: shows.endAir })
				.from(shows)
				.where(and(eq(shows.kind, "collection"), eq(shows.id, id)))
				.limit(1);
			if (!existing) {
				return status(404, {
					status: 404,
					message: "No collection found with the given id.",
				});
			}
			const ret = await seedCollection(body, existing);
			if ("status" in ret) return status(ret.status, ret);
			return ret;
		},
		{
			detail: {
				tags: ["collections"],
				description: comment`
					Update an existing collection & its metadata.
					Collections are created when seeding one of their movies or series.
				`,
			},
			params: t.Object({
				id: t.String({
					format: "uuid",
					description: "The id of the collection to update.",
				}),
			}),
			body: t.Composite([
				t.Omit(SeedCollection, ["slug"]),
				t.Object({
					slug: t.Optional(
						t.String({
							format: "slug",
							description:
								"Rename the collection. Leave it unset to keep the current slug.",
						}),
					),
				}),
			]),
			response: {
				200: Resource(),
				404: {
					...KError,
					description: "No collection found with the given id.",
				},
				409: {
					...ShowConflict,
					description: comment`
						Another collection with the same external ids or the new slug already exists, \`details\` contains its id, slug & which one conflicted.
					`,
				},
				422: KError,
			},
		},
	)
	.delete(
		"/movies/:id",
		async ({ params: { id }, status }) => {
			const [deleted] = await db
				.delete(shows)
				.where(
					and(
						eq(shows.kind, "movie"),
						isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
					),
				)
				.returning({
					id: shows.id,
					slug: shows.slug,
					collectionPk: shows.collectionPk,
				});
			if (!deleted) {
				return status(404, {
					status: 404,
					message: "No movie found with the given id or slug.",
				});
			}
			const { collectionPk, ...ret } = deleted;
			if (collectionPk) await updateAvailableCount(db, [collectionPk]);
			await broadcast(db, { action: "deleted", kind: "movie", ...ret });
			return ret;
		},
		{
			detail: {
				tags: ["movies"],
				description: "Delete a movie by id or slug.",
			},
			params: t.Object({
				id: t.String({
					description: "The id or slug of the movie to delete.",
				}),
			}),
			response: {
				200: Resource(),
				404: {
					...KError,
					description: "No movie found with the given id or slug.",
				},
			},
		},
	)
	.delete(
		"/series/:id",
		async ({ params: { id }, status }) => {
			const [deleted] = await db
				.delete(shows)
				.where(
					and(
						eq(shows.kind, "serie"),
						isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
					),
				)
				.returning({
					id: shows.id,
					slug: shows.slug,
					collectionPk: shows.collectionPk,
				});
			if (!deleted) {
				return status(404, {
					status: 404,
					message: "No serie found with the given id or slug.",
				});
			}
			const { collectionPk, ...ret } = deleted;
			if (collectionPk) await updateAvailableCount(db, [collectionPk]);
			await broadcast(db, { action: "deleted", kind: "serie", ...ret });
			return ret;
		},
		{
			detail: {
				tags: ["series"],
				description: "Delete a serie by id or slug.",
			},
			params: t.Object({
				id: t.String({
					description: "The id or slug of the serie to delete.",
				}),
			}),
			response: {
				200: Resource(),
				404: {
					...KError,
					description: "No serie found with the given id or slug.",
				},
			},
		},
	)
	.delete(
		"/collections/:id",
		async ({ params: { id }, status }) => {
			const [deleted] = await db
				.delete(shows)
				.where(
					and(
						eq(shows.kind, "collection"),
						isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
					),
				)
				.returning({ id: shows.id, slug: shows.slug });
			if (!deleted) {
				return status(404, {
					status: 404,
					message: "No collection found with the given id or slug.",
				});
			}
			await broadcast(db, {
				action: "deleted",
				kind: "collection",
				...deleted,
			});
			return deleted;
		},
		{
			detail: {
				tags: ["collections"],
				description: "Delete a collection by id or slug.",
			},
			params: t.Object({
				id: t.String({
					description: "The id or slug of the collection to delete.",
				}),
			}),
			response: {
				200: Resource(),
				404: {
					...KError,
					description: "No collection found with the given id or slug.",
				},
			},
		},
	);
