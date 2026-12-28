import { eq } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { auth } from "~/auth";
import { db } from "~/db";
import { keys, webhooks } from "~/db/schema";
import { isUniqueConstraint } from "~/db/utils";
import { KError } from "~/models/error";
import { isUuid, Page } from "~/models/utils";
import { SeedWebhook, Webhook } from "~/models/webhook";
import { comment } from "~/utils";
import { publicKey, sendWebhook } from "~/webhooks";

export const webhooksH = new Elysia({ prefix: "/webhooks", tags: ["webhooks"] })
	.use(auth)
	.get(
		"",
		async ({ request }) => {
			const items = await db
				.select()
				.from(webhooks)
				.orderBy(webhooks.createdAt, webhooks.pk);
			return { items, this: request.url, next: null };
		},
		{
			detail: {
				description:
					"List webhooks, they receive the same events as websockets.",
			},
			permissions: ["webhooks.read"],
			response: {
				200: Page(Webhook),
			},
		},
	)
	.post(
		"",
		async ({ body, status }) => {
			try {
				const [ret] = await db
					.insert(webhooks)
					.values({
						...body,
						source: "custom",
					})
					.returning();
				return status(201, ret as Webhook);
			} catch (e) {
				if (isUniqueConstraint(e)) {
					return status(409, {
						status: 409,
						message: `A webhook named '${body.name}' already exists.`,
					});
				}
				throw e;
			}
		},
		{
			detail: {
				description: "Create a webhook.",
			},
			body: SeedWebhook,
			permissions: ["webhooks.write"],
			response: {
				201: Webhook,
				409: { ...KError, description: "A webhook with this name exists." },
				422: KError,
			},
		},
	)
	.patch(
		"/:id",
		async ({ params: { id }, body, status }) => {
			const existing = await db.query.webhooks.findFirst({
				where: isUuid(id) ? eq(webhooks.id, id) : eq(webhooks.name, id),
			});
			if (!existing)
				return status(404, {
					status: 404,
					message: `No webhook found with the id or name '${id}'.`,
				});
			if (existing.source === "env") {
				return status(403, {
					status: 403,
					message:
						"Webhooks defined via environment variables can't be edited.",
				});
			}
			try {
				const [ret] = await db
					.update(webhooks)
					.set(body)
					.where(eq(webhooks.pk, existing.pk))
					.returning();
				return ret;
			} catch (e) {
				if (isUniqueConstraint(e)) {
					return status(409, {
						status: 409,
						message: `A webhook named '${body.name}' already exists.`,
					});
				}
				throw e;
			}
		},
		{
			detail: { description: "Edit a webhook." },
			params: t.Object({
				id: t.String({ description: "The id or name of the webhook." }),
			}),
			body: t.Partial(SeedWebhook),
			permissions: ["webhooks.write"],
			response: {
				200: Webhook,
				403: KError,
				404: KError,
				409: { ...KError, description: "A webhook with this name exists." },
				422: KError,
			},
		},
	)
	.delete(
		"/:id",
		async ({ params: { id }, status }) => {
			const existing = await db.query.webhooks.findFirst({
				where: isUuid(id) ? eq(webhooks.id, id) : eq(webhooks.name, id),
			});
			if (!existing)
				return status(404, {
					status: 404,
					message: `No webhook found with the id or name '${id}'.`,
				});
			if (existing.source === "env") {
				return status(403, {
					status: 403,
					message:
						"Webhooks defined via environment variables can't be deleted.",
				});
			}
			const [ret] = await db
				.delete(webhooks)
				.where(eq(webhooks.pk, existing.pk))
				.returning();
			return ret;
		},
		{
			detail: { description: "Delete a webhook and its pending deliveries." },
			params: t.Object({
				id: t.String({ description: "The id or name of the webhook." }),
			}),
			permissions: ["webhooks.write"],
			response: {
				200: Webhook,
				403: KError,
				404: KError,
			},
		},
	)
	.get(
		"/public-key",
		async () => {
			const [{ value }] = await db
				.select({ value: keys.value })
				.from(keys)
				.where(eq(keys.name, "webhook"));
			return { publicKey: publicKey(value) };
		},
		{
			detail: {
				description: comment`
					Public key used to verify webhooks signatures (https://www.standardwebhooks.com/ asymmetric \`v2a\` scheme).
					The endpoint id of a webhook is its name.
				`,
			},
			response: {
				200: t.Object({
					publicKey: t.String({
						description: "Ed25519 public key.",
						examples: ["whpk_uWKK13PfwqyOgrqT0OrWKcS2uVD7e89+oUKnkoPjx7w="],
					}),
				}),
			},
		},
	)
	.post(
		"/:id/test",
		async ({ params: { id }, status }) => {
			const [hook] = await db
				.select({ name: webhooks.name, url: webhooks.url, key: keys.value })
				.from(webhooks)
				.innerJoin(keys, eq(keys.name, "webhook"))
				.where(isUuid(id) ? eq(webhooks.id, id) : eq(webhooks.name, id));
			if (!hook)
				return status(404, {
					status: 404,
					message: `No webhook found with the id or name '${id}'.`,
				});
			return await sendWebhook(
				hook,
				crypto.randomUUID(),
				JSON.stringify({ action: "ping" }),
			);
		},
		{
			detail: {
				description: "Send a `{ action: 'ping' }` event to the webhook.",
			},
			params: t.Object({
				id: t.String({ description: "The id or name of the webhook." }),
			}),
			permissions: ["webhooks.write"],
			response: {
				200: t.Object({
					status: t.Nullable(t.Integer({ description: "Receiver's status." })),
					error: t.Nullable(t.String()),
				}),
				404: KError,
			},
		},
	);
