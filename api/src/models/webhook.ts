import { t } from "elysia";
import { EventKind } from "~/events";

export const SeedWebhook = t.Object({
	name: t.String({
		pattern: "^[a-z0-9_-]+$",
		maxLength: 255,
		description:
			"Used as the endpoint id to verify signatures, renaming a webhook requires updating its receiver.",
		examples: ["my-service"],
	}),
	url: t.String({
		pattern: "^https?://",
		description: "Url events are POSTed to.",
		examples: ["http://my-service:8080/kyoo"],
	}),
	kinds: t.Nullable(
		t.Array(EventKind, {
			description: "Event kinds to send, null to send all of them.",
		}),
		{ default: null },
	),
});
export type SeedWebhook = typeof SeedWebhook.static;

export const Webhook = t.Object({
	id: t.String({ format: "uuid" }),
	name: t.String(),
	url: t.String(),
	kinds: t.Nullable(t.Array(EventKind)),
	source: t.UnionEnum(["env", "custom"], {
		description: "Webhooks defined via environment variables are read-only.",
	}),
	createdAt: t.Date(),
	lastDeliveredAt: t.Nullable(t.Date()),
	lastStatus: t.Nullable(t.Integer()),
	lastError: t.Nullable(t.String()),
});
export type Webhook = typeof Webhook.static;
