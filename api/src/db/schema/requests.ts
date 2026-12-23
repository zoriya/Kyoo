import {
	index,
	integer,
	jsonb,
	primaryKey,
	text,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "./profiles";
import { shows } from "./shows";
import { schema } from "./utils";

export const requestStatus = schema.enum("request_status", [
	"pending",
	"approved",
	"denied",
	"failed",
	"available",
]);

export const requests = schema.table(
	"requests",
	{
		pk: integer().primaryKey().generatedAlwaysAsIdentity(),
		id: uuid().notNull().unique().defaultRandom(),
		showPk: integer()
			.notNull()
			.references(() => shows.pk, { onDelete: "cascade" }),
		// null for movies or to request a whole serie
		seasonNumber: integer(),
		status: requestStatus().notNull().default("pending"),
		reason: text(),
		decidedBy: integer().references(() => profiles.pk, {
			onDelete: "set null",
		}),
		decidedAt: timestamp({ withTimezone: true, precision: 3 }),
		// ids of this request in external tools (seerr...)
		externalId: jsonb().$type<Record<string, string>>().notNull().default({}),

		createdAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
	},
	(t) => [
		unique("request_unique").on(t.showPk, t.seasonNumber).nullsNotDistinct(),
		index("request_status").on(t.status),
	],
);

export const requestProfiles = schema.table(
	"request_profiles",
	{
		requestPk: integer()
			.notNull()
			.references(() => requests.pk, { onDelete: "cascade" }),
		profilePk: integer()
			.notNull()
			.references(() => profiles.pk, { onDelete: "cascade" }),
		createdAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		primaryKey({ columns: [t.requestPk, t.profilePk] }),
		index("request_profiles_profile").on(t.profilePk),
	],
);
