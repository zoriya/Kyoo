import { and, eq, exists, gt, inArray, ne, notExists, sql } from "drizzle-orm";
import Elysia, { t } from "elysia";
import { auth } from "~/auth";
import { db } from "~/db";
import {
	profiles,
	requestProfiles,
	requests,
	seasons,
	shows,
} from "~/db/schema";
import { array, getColumns, jsonbBuildObject } from "~/db/utils";
import { KError } from "~/models/error";
import { madeInAbyss } from "~/models/examples";
import { Request, RequestStatus } from "~/models/request";
import type { Profile } from "~/models/user";
import { isUuid } from "~/models/utils";
import { comment, uniq } from "~/utils";
import { broadcast } from "~/websockets";
import { getOrCreateProfile } from "../profiles/profile";

export const requestsH = new Elysia({ tags: ["requests"] })
	.use(auth)
	.guard({
		params: t.Object({
			kind: t.UnionEnum(["movies", "series"]),
			id: t.String({
				description: "The id or slug of the movie or serie.",
				example: madeInAbyss.slug,
			}),
		}),
	})
	.post(
		"/:kind/:id/requests",
		async ({
			params: { kind, id },
			body: { seasons: seasonNumbers, user, externalId },
			jwt: { sub, username, permissions },
			status,
		}) => {
			if (user && !permissions.includes("requests.impersonate")) {
				return status(403, {
					status: 403,
					message: "Missing permission: 'requests.impersonate'.",
					details: { current: permissions, required: ["requests.impersonate"] },
				});
			}
			if (kind === "movies" && seasonNumbers) {
				return status(422, {
					status: 422,
					message: "Movies don't have seasons.",
				});
			}
			const profilePk = await getOrCreateProfile(
				user ?? sub,
				// we don't know the username of users requested on behalf of
				user ? undefined : username,
			);
			if (!profilePk) {
				return status(401, {
					status: 401,
					message: "Guests can't make requests.",
				});
			}

			const [show] = await db
				.select({
					pk: shows.pk,
					id: shows.id,
					slug: shows.slug,
					kind: sql<"movie" | "serie">`${shows.kind}`,
					availableCount: shows.availableCount,
					availableSeasons: array<number>(
						db
							.select({ seasonNumber: seasons.seasonNumber })
							.from(seasons)
							.where(
								and(
									eq(seasons.showPk, shows.pk),
									gt(seasons.availableCount, 0),
								),
							),
					),
					missingSeasons: array<number>(
						db
							.select({ seasonNumber: seasons.seasonNumber })
							.from(seasons)
							.where(
								and(
									eq(seasons.showPk, shows.pk),
									ne(seasons.seasonNumber, 0),
									gt(seasons.entriesCount, 0),
									eq(seasons.availableCount, 0),
								),
							)
							.orderBy(seasons.seasonNumber),
					),
				})
				.from(shows)
				.where(
					and(
						eq(shows.kind, kind === "movies" ? "movie" : "serie"),
						isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
					),
				)
				.limit(1);
			if (!show) {
				return status(404, {
					status: 404,
					message: `No ${kind} found with the id or slug: '${id}'.`,
				});
			}
			const wanted =
				show.kind === "movie"
					? [null]
					: seasonNumbers
						? uniq(seasonNumbers).sort((a, b) => a - b)
						: show.missingSeasons;
			const available = seasonNumbers
				? show.availableSeasons.filter((x) => seasonNumbers.includes(x))
				: show.availableSeasons;
			if (
				show.kind === "movie"
					? show.availableCount > 0
					: !wanted.length || (seasonNumbers && available.length)
			) {
				return status(409, {
					status: 409,
					message: "This is already available, no need to request it.",
					details: { availableSeasons: available },
				});
			}

			const { showPk, decidedBy, ...requestCols } = getColumns(requests);
			const [ret, voted] = await db.transaction(async (tx) => {
				const ret = await tx
					.insert(requests)
					.values(
						wanted.map((seasonNumber) => ({
							showPk: show.pk,
							seasonNumber,
							externalId,
						})),
					)
					.onConflictDoUpdate({
						target: [requests.showPk, requests.seasonNumber],
						set: {
							externalId: sql`${requests.externalId} || excluded.external_id`,
						},
					})
					.returning(requestCols);
				const voted = await tx
					.insert(requestProfiles)
					.values(ret.map((x) => ({ requestPk: x.pk, profilePk })))
					.onConflictDoNothing()
					.returning();
				await broadcast(tx, {
					action: voted.length ? "created" : "updated",
					kind: "request",
					show: { id: show.id, slug: show.slug, kind: show.kind },
				});
				return [ret, voted] as const;
			});
			return status(voted.length ? 201 : 200, ret);
		},
		{
			detail: {
				description: comment`
					Request a movie, a serie or some of its seasons.
					If someone already requested it, this adds your vote.
				`,
			},
			body: t.Object({
				seasons: t.Nullable(
					t.Array(t.Integer({ minimum: 1 }), {
						minItems: 1,
						description:
							"Seasons to request. Leave null to request a movie or every missing season of a serie.",
					}),
					{ default: null },
				),
				user: t.Optional(
					t.String({
						format: "uuid",
						description: comment`
							Request on behalf of this user (needs \`requests.impersonate\`).
							Used by external tools (seerr...) to sync their requests.
						`,
					}),
				),
				externalId: t.Record(t.String(), t.String(), {
					default: {},
					description: "Id of this request in an external tool (seerr...)",
					examples: [{ seerr: "42" }],
				}),
			}),
			response: {
				200: t.Array(t.Omit(Request, ["decidedBy", "votes", "mine", "users"]), {
					description: "You already requested this.",
				}),
				201: t.Array(t.Omit(Request, ["decidedBy", "votes", "mine", "users"]), {
					description: "Requested (one request per season).",
				}),
				401: { ...KError, description: "Guests can't make requests." },
				403: KError,
				404: KError,
				409: {
					...KError,
					description:
						"This is already available. `details.availableSeasons` lists the available seasons you asked for.",
				},
				422: KError,
			},
			permissions: ["requests.create"],
		},
	)
	.delete(
		"/:kind/:id/requests",
		async ({
			params: { kind, id },
			query: { user, seasons: seasonNumbers },
			jwt: { sub, permissions },
			status,
		}) => {
			if (user && !permissions.includes("requests.impersonate")) {
				return status(403, {
					status: 403,
					message: "Missing permission: 'requests.impersonate'.",
					details: { current: permissions, required: ["requests.impersonate"] },
				});
			}
			const [show] = await db
				.select({
					pk: shows.pk,
					id: shows.id,
					slug: shows.slug,
					kind: sql<"movie" | "serie">`${shows.kind}`,
				})
				.from(shows)
				.where(
					and(
						eq(shows.kind, kind === "movies" ? "movie" : "serie"),
						isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
					),
				)
				.limit(1);
			if (!show) {
				return status(404, {
					status: 404,
					message: `No ${kind} found with the id or slug: '${id}'.`,
				});
			}

			const deleted = await db.transaction(async (tx) => {
				const deleted = await tx
					.delete(requestProfiles)
					.where(
						and(
							inArray(
								requestProfiles.requestPk,
								tx
									.select({ pk: requests.pk })
									.from(requests)
									.where(
										and(
											eq(requests.showPk, show.pk),
											seasonNumbers
												? inArray(requests.seasonNumber, seasonNumbers)
												: undefined,
										),
									),
							),
							eq(
								requestProfiles.profilePk,
								tx
									.select({ pk: profiles.pk })
									.from(profiles)
									.where(eq(profiles.id, user ?? sub)),
							),
						),
					)
					.returning({ pk: requestProfiles.requestPk });
				if (!deleted.length) return false;

				// nobody wants it anymore and nobody took a decision yet, forget about it.
				await tx
					.delete(requests)
					.where(
						and(
							eq(requests.showPk, show.pk),
							eq(requests.status, "pending"),
							notExists(
								tx
									.select()
									.from(requestProfiles)
									.where(eq(requestProfiles.requestPk, requests.pk)),
							),
						),
					);
				await broadcast(tx, {
					action: "deleted",
					kind: "request",
					show: { id: show.id, slug: show.slug, kind: show.kind },
				});
				return true;
			});
			if (!deleted) {
				return status(404, {
					status: 404,
					message: "You did not request this.",
				});
			}
			return status(204, undefined);
		},
		{
			detail: { description: "Remove your request (or vote)." },
			query: t.Object({
				user: t.Optional(
					t.String({
						format: "uuid",
						description:
							"Remove the request of this user instead (needs `requests.impersonate`).",
					}),
				),
				seasons: t.Optional(
					t.Array(t.Integer({ minimum: 1 }), {
						description:
							"Only remove your requests of these seasons. Every request of the show is removed if not specified.",
					}),
				),
			}),
			response: {
				204: t.Void(),
				403: KError,
				404: KError,
			},
			permissions: ["requests.create"],
		},
	)
	.patch(
		"/:kind/:id/requests",
		async ({
			params: { kind, id },
			body: { seasons: seasonNumbers, status: newStatus, reason, externalId },
			jwt: { sub, username },
			status,
		}) => {
			if (kind === "movies" && seasonNumbers) {
				return status(422, {
					status: 422,
					message: "Movies don't have seasons.",
				});
			}
			const deciderPk = await getOrCreateProfile(sub, username);

			const { pk, showPk, ...requestCols } = getColumns(requests);
			const ret = await db
				.update(requests)
				.set({
					...(newStatus && {
						status: newStatus,
						reason: reason ?? null,
						...(newStatus !== "pending"
							? { decidedBy: deciderPk, decidedAt: sql`now()` }
							: { decidedBy: null, decidedAt: null }),
					}),
					...(externalId && {
						externalId: sql`${requests.externalId} || ${externalId}::jsonb`,
					}),
				})
				.from(shows)
				.where(
					and(
						eq(requests.showPk, shows.pk),
						eq(shows.kind, kind === "movies" ? "movie" : "serie"),
						isUuid(id) ? eq(shows.id, id) : eq(shows.slug, id),
						seasonNumbers
							? inArray(requests.seasonNumber, seasonNumbers)
							: undefined,
					),
				)
				.returning({
					...requestCols,
					decidedBy: sql<Profile | null>`${db
						.select({
							json: jsonbBuildObject<Profile>({
								id: profiles.id,
								username: profiles.username,
							}),
						})
						.from(profiles)
						.where(eq(profiles.pk, requests.decidedBy))}`,
					votes: db.$count(
						requestProfiles,
						eq(requestProfiles.requestPk, requests.pk),
					),
					mine: exists(
						db
							.select()
							.from(requestProfiles)
							.innerJoin(profiles, eq(profiles.pk, requestProfiles.profilePk))
							.where(
								and(
									eq(requestProfiles.requestPk, requests.pk),
									eq(profiles.id, sub),
								),
							),
					).mapWith(Boolean),
					show: {
						id: shows.id,
						slug: shows.slug,
						kind: sql<"movie" | "serie">`${shows.kind}`,
					},
				});
			if (!ret.length) {
				return status(404, {
					status: 404,
					message: `No request found for the ${kind} '${id}'.`,
				});
			}

			await broadcast(db, {
				action: "updated",
				kind: "request",
				show: ret[0].show,
			});
			return ret.map(({ show, ...x }) => x);
		},
		{
			detail: {
				description: "Approve, deny or update the status of requests.",
			},
			body: t.Object({
				seasons: t.Optional(
					t.Array(t.Integer({ minimum: 1 }), {
						minItems: 1,
						description:
							"Only update the requests of these seasons. Every request of the show is updated if not specified.",
					}),
				),
				status: t.Optional({ ...RequestStatus, default: undefined }),
				reason: t.Optional(t.Nullable(t.String())),
				externalId: t.Optional(
					t.Record(t.String(), t.String(), {
						description: "Merged with the existing external ids.",
					}),
				),
			}),
			response: {
				200: t.Array(Request),
				404: KError,
				422: KError,
			},
			permissions: ["requests.write"],
		},
	);
