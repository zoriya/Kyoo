import {
	index,
	integer,
	jsonb,
	text,
	timestamp,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import type { EventKind } from "~/events";
import { schema } from "./utils";

export const webhookSource = schema.enum("webhook_source", ["env", "custom"]);

export const webhooks = schema.table("webhooks", {
	pk: integer().primaryKey().generatedAlwaysAsIdentity(),
	id: uuid().notNull().unique().defaultRandom(),
	name: varchar({ length: 255 }).notNull().unique(),
	url: text().notNull(),
	// event kinds to send, null for all of them
	kinds: text().array().$type<EventKind[]>(),
	source: webhookSource().notNull().default("custom"),
	createdAt: timestamp({ withTimezone: true, precision: 3 })
		.notNull()
		.defaultNow(),
	lastDeliveredAt: timestamp({ withTimezone: true, precision: 3 }),
	lastStatus: integer(),
	lastError: text(),
});

export const webhookDeliveries = schema.table(
	"webhook_deliveries",
	{
		pk: integer().primaryKey().generatedAlwaysAsIdentity(),
		// sent as the `webhook-id` header, stays the same between retries
		id: uuid().notNull().unique().defaultRandom(),
		webhookPk: integer()
			.notNull()
			.references(() => webhooks.pk, { onDelete: "cascade" }),
		payload: jsonb().notNull(),
		attempt: integer().notNull().default(0),
		nextAttemptAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.defaultNow(),
		createdAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.defaultNow(),
	},
	(t) => [index("webhook_deliveries_next").on(t.nextAttemptAt, t.pk)],
);

// keys generated once & shared by every replica (the webhook signing key for example)
export const keys = schema.table("keys", {
	name: varchar({ length: 255 }).primaryKey(),
	value: text().notNull(),
	createdAt: timestamp({ withTimezone: true, precision: 3 })
		.notNull()
		.defaultNow(),
});
