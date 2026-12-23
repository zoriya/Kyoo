import { t } from "elysia";
import { comment } from "~/utils";
import { Profile } from "./user";

export const RequestStatus = t.UnionEnum(
	["pending", "approved", "denied", "failed", "available"],
	{
		description: comment`
			pending: waiting for an admin.
			approved/denied: an admin (or an external tool) took a decision.
			failed: an external tool could not fulfill the request.
			available: videos are available, set automatically by kyoo.
		`,
	},
);
export type RequestStatus = typeof RequestStatus.static;

export const Request = t.Object({
	id: t.String({ format: "uuid" }),
	seasonNumber: t.Nullable(
		t.Integer({
			minimum: 0,
			description: "Requested season. Null for movies or whole series.",
		}),
	),
	status: RequestStatus,
	reason: t.Nullable(t.String({ description: "Why it was denied/failed" })),
	decidedBy: t.Nullable({
		...Profile,
		description: "User (or apikey) that approved/denied it",
	}),
	decidedAt: t.Nullable(t.Date()),
	votes: t.Integer({ description: "Number of users that requested it" }),
	mine: t.Boolean({ description: "True if you requested it" }),
	users: t.Optional(
		t.Array(
			t.Composite([
				Profile,
				t.Object({
					requestedAt: t.Date({ description: "When this user requested it" }),
				}),
			]),
			{
				description:
					"Users that requested it. Only set if you have `users.read`.",
			},
		),
	),
	externalId: t.Record(t.String(), t.String(), {
		description: "Ids of this request in external tools (seerr...)",
	}),
	createdAt: t.Date({ description: "When it was first requested" }),
	updatedAt: t.Date(),
});
export type Request = typeof Request.static;

export const ShowRequest = t.Object({
	votes: t.Integer({
		description:
			"Number of users that requested this show (or some of its seasons)",
	}),
	requestedAt: t.Date({ description: "When it was first requested" }),
	items: t.Array(Request, {
		description:
			"One request per requested season, or a single one for movies & whole series.",
	}),
});
export type ShowRequest = typeof ShowRequest.static;
