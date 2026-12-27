import { z } from "zod/v4";
import { zdate } from "./utils/utils";

export const RequestStatus = z.enum([
	"pending",
	"approved",
	"denied",
	"failed",
	"available",
]);
export type RequestStatus = z.infer<typeof RequestStatus>;

export const Request = z.object({
	id: z.string(),
	seasonNumber: z.int().nullable(),
	status: RequestStatus,
	reason: z.string().nullable(),
	decidedBy: z
		.object({ id: z.string(), username: z.string().nullable() })
		.nullable(),
	decidedAt: zdate().nullable(),
	votes: z.int(),
	mine: z.boolean(),
	users: z
		.array(
			z.object({
				id: z.string(),
				username: z.string().nullable(),
				requestedAt: zdate(),
			}),
		)
		.optional(),
	externalId: z.record(z.string(), z.string()),
	createdAt: zdate(),
	updatedAt: zdate(),
});
export type Request = z.infer<typeof Request>;

export const ShowRequest = z.object({
	votes: z.int(),
	requestedAt: zdate(),
	items: z.array(Request),
});
export type ShowRequest = z.infer<typeof ShowRequest>;
