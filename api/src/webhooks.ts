import { createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import { getLogger } from "@logtape/logtape";
import { Value } from "@sinclair/typebox/value";
import { and, eq, isNull, lte, notInArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { version } from "package.json";
import type { PoolClient } from "pg";
import { WebhookAsymmetric } from "standardwebhooks";
import { db, type Transaction } from "./db";
import { keys, profiles, webhookDeliveries, webhooks } from "./db/schema";
import { getColumns, sqlarr } from "./db/utils";
import { Event, EventC, EventKind, UserEvent, UserEventC } from "./events";
import { record } from "./otel";

const logger = getLogger();

const maxAttempts = 10;

// WEBHOOK_<NAME>_URL & WEBHOOK_<NAME>_KINDS
export const syncEnvWebhooks = record("syncEnvWebhooks", async () => {
	const hooks = Object.entries(process.env)
		.map(
			([key, url]) =>
				[/^WEBHOOK_([A-Za-z0-9_-]+)_URL$/.exec(key)?.[1], url] as const,
		)
		.filter((x): x is [string, string] => !!x[0] && !!x[1])
		.map(([name, url]) => {
			const kinds =
				process.env[`WEBHOOK_${name}_KINDS`]
					?.split(",")
					.map((x) => x.trim())
					.filter((x) => x) || null;
			const invalid = kinds?.filter(
				(x) => !(EventKind.enum as string[]).includes(x),
			);
			if (invalid?.length) {
				throw new Error(
					`Invalid WEBHOOK_${name}_KINDS: ${invalid.join(", ")}. Valid kinds are: ${EventKind.enum.join(", ")}.`,
				);
			}
			return {
				name: name.toLowerCase(),
				url,
				kinds: kinds as EventKind[] | null,
				source: "env" as const,
			};
		});

	await db.transaction(async (tx) => {
		if (hooks.length) {
			await tx
				.insert(webhooks)
				.values(hooks)
				.onConflictDoUpdate({
					target: webhooks.name,
					set: {
						url: sql`excluded.url`,
						kinds: sql`excluded.kinds`,
						source: sql`excluded.source`,
					},
				});
		}
		await tx.delete(webhooks).where(
			and(
				eq(webhooks.source, "env"),
				notInArray(
					webhooks.name,
					hooks.map((x) => x.name),
				),
			),
		);
	});
	if (hooks.length) {
		logger.info("Registered webhooks from env: {names}", {
			names: hooks.map((x) => x.name),
		});
	}
});

export const queueWebhooks = async (
	tx: Transaction,
	events: (Event | UserEvent)[],
	userPk?: number,
) => {
	const q = tx
		.select({
			webhookPk: webhooks.pk,
			payload: (userPk
				? sql`e.payload || jsonb_build_object('user', ${profiles.id})`
				: sql`e.payload`
			).as("payload"),
		})
		.from(sql`unnest(${sqlarr(events)}::jsonb[]) as e(payload)`)
		.innerJoin(
			webhooks,
			or(
				isNull(webhooks.kinds),
				sql`e.payload->>'kind' = any(${webhooks.kinds})`,
			),
		)
		.$dynamic();
	if (userPk) q.innerJoin(profiles, eq(profiles.pk, userPk));
	const ret = await tx
		.insert(webhookDeliveries)
		.select(q)
		.returning({ pk: webhookDeliveries.pk });
	if (ret.length) await tx.execute(sql`notify kyoo_webhook`);
};

export const createWebhookKey = record("createWebhookKey", async () => {
	await db
		.insert(keys)
		.values({
			name: "webhook",
			value: generateKeyPairSync("ed25519").privateKey.export({
				format: "pem",
				type: "pkcs8",
			}) as string,
		})
		.onConflictDoNothing();
});

export const publicKey = (key: string) =>
	WebhookAsymmetric.formatPublicKey(
		createPublicKey(key).export({ format: "der", type: "spki" }),
	);

// https://www.standardwebhooks.com/ asymmetric (v2a) signature
export async function sendWebhook(
	hook: { name: string; url: string; key: string },
	id: string,
	body: string,
): Promise<{ status: number | null; error: string | null }> {
	const now = new Date();
	const signature = WebhookAsymmetric.formatSignature(
		sign(
			null,
			WebhookAsymmetric.signedContentHash(hook.name, id, now, body),
			hook.key,
		),
	);
	try {
		const resp = await fetch(hook.url, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"User-Agent": `Kyoo v${version}`,
				"webhook-id": id,
				"webhook-timestamp": Math.floor(now.getTime() / 1000).toString(),
				"webhook-signature": signature,
			},
			body,
			redirect: "manual",
			signal: AbortSignal.timeout(10_000),
		});
		await resp.body?.cancel();
		return {
			status: resp.status,
			error: resp.ok ? null : `${resp.status} ${resp.statusText}`,
		};
	} catch (e) {
		return { status: null, error: e instanceof Error ? e.message : String(e) };
	}
}

export const processWebhooks = record(
	"processWebhooks",
	async (waitToFinish = false) => {
		let running = false;
		async function processAll() {
			if (running) return;
			running = true;
			try {
				let found = true;
				while (found) {
					const founds = await Promise.all([...new Array(10)].map(deliverOne));
					found = founds.some((x) => x);
				}
			} catch (e) {
				logger.error("Failed to process webhooks. error={error}", {
					error: e,
				});
			} finally {
				running = false;
			}
		}
		// retries & deliveries queued while we were already running
		const interval = setInterval(processAll, 10_000);

		const client = (await db.$client.connect()) as PoolClient;
		client.on("notification", (evt) => {
			if (evt.channel !== "kyoo_webhook") return;
			processAll();
		});
		await client.query("listen kyoo_webhook");

		if (waitToFinish) await processAll();
		else processAll();
		return () => {
			clearInterval(interval);
			client.release(true);
		};
	},
);

const deliverOne = record("deliverWebhook", async () => {
	return await db.transaction(async (tx) => {
		// pg wants unqualified names in `for update of`
		// drizzle writes `"kyoo"."webhook_deliveries"` unless aliased
		const d = alias(webhookDeliveries, "d");
		const [delivery] = await tx
			.select({
				...getColumns(d),
				hook: { name: webhooks.name, url: webhooks.url, key: keys.value },
			})
			.from(d)
			.innerJoin(webhooks, eq(webhooks.pk, d.webhookPk))
			.innerJoin(keys, eq(keys.name, "webhook"))
			.where(lte(d.nextAttemptAt, sql`now()`))
			.orderBy(d.nextAttemptAt, d.pk)
			.for("update", { of: d, skipLocked: true })
			.limit(1);
		if (!delivery) return false;

		const { user, ...raw } = delivery.payload as Record<string, unknown>;
		const event = Value.Clean(user ? UserEvent : Event, raw);
		const validator = user ? UserEventC : EventC;
		if (!validator.Check(event)) {
			logger.error("Dropping invalid webhook event {event}: {errors}", {
				event,
				errors: [...validator.Errors(event)],
			});
			await tx
				.delete(webhookDeliveries)
				.where(eq(webhookDeliveries.pk, delivery.pk));
			return true;
		}

		const ret = await sendWebhook(
			delivery.hook,
			delivery.id,
			JSON.stringify(user ? { ...(event as object), user } : event),
		);
		if (!ret.error || delivery.attempt + 1 >= maxAttempts) {
			if (ret.error) {
				logger.error(
					"Dropping webhook delivery after {attempts} attempts. url={url} error={error}",
					{ attempts: maxAttempts, url: delivery.hook.url, error: ret.error },
				);
			}
			await tx
				.delete(webhookDeliveries)
				.where(eq(webhookDeliveries.pk, delivery.pk));
		} else {
			await tx
				.update(webhookDeliveries)
				.set({
					attempt: sql`${webhookDeliveries.attempt} + 1`,
					nextAttemptAt: sql`now() + interval '10 seconds' * power(3, ${webhookDeliveries.attempt})`,
				})
				.where(eq(webhookDeliveries.pk, delivery.pk));
		}
		await tx
			.update(webhooks)
			.set({
				lastStatus: ret.status,
				lastError: ret.error,
				...(!ret.error && { lastDeliveredAt: sql`now()` }),
			})
			.where(eq(webhooks.pk, delivery.webhookPk));
		return true;
	});
});
