import { relations, sql } from "drizzle-orm";
import {
	index,
	integer,
	jsonb,
	text,
	timestamp,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import type { Character } from "~/models/staff";
import { shows } from "./shows";
import { externalid, image, schema } from "./utils";

export const occupation = schema.enum("occupation", [
	"actor",
	"director",
	"writter",
	"producer",
	"music",
	"crew",
	"other",
]);

export const staff = schema.table(
	"staff",
	{
		pk: integer().primaryKey().generatedAlwaysAsIdentity(),
		id: uuid().notNull().unique().defaultRandom(),
		slug: varchar({ length: 255 }).notNull().unique(),
		name: text().notNull(),
		latinName: text(),
		image: image(),
		externalId: externalid(),
		occupations: occupation().array().notNull().default([]),

		createdAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.$onUpdate(() => new Date()),
	},
	(t) => [index("staff_image_img").on(sql`(${t.image} ->> 'id')`)],
);

export const roles = schema.table(
	"roles",
	{
		pk: integer().primaryKey().generatedAlwaysAsIdentity(),
		id: uuid().notNull().unique().defaultRandom(),
		showPk: integer()
			.notNull()
			.references(() => shows.pk, { onDelete: "cascade" }),
		staffPk: integer()
			.notNull()
			.references(() => staff.pk, { onDelete: "cascade" }),
		kind: occupation().notNull(),
		order: integer().notNull(),
		character: jsonb().$type<Character>(),
	},
	(t) => [
		index("role_kind").using("hash", t.kind),
		index("role_order").on(t.order),
		index("role_character_img").on(sql`(${t.character}['image'] ->> 'id')`),
	],
);

export const staffRelations = relations(staff, ({ many }) => ({
	roles: many(roles, { relationName: "staff_roles" }),
}));
export const rolesRelations = relations(roles, ({ one }) => ({
	staff: one(staff, {
		relationName: "staff_roles",
		fields: [roles.staffPk],
		references: [staff.pk],
	}),
	show: one(shows, {
		relationName: "show_roles",
		fields: [roles.showPk],
		references: [shows.pk],
	}),
}));
