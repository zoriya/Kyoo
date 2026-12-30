import { relations, sql } from "drizzle-orm";
import {
	type AnyPgColumn,
	check,
	date,
	index,
	integer,
	jsonb,
	primaryKey,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import type { Original } from "~/models/utils";
import { entries } from "./entries";
import { seasons } from "./seasons";
import { roles } from "./staff";
import { showStudioJoin } from "./studios";
import { externalid, image, language, schema } from "./utils";

export const showKind = schema.enum("show_kind", [
	"serie",
	"movie",
	"collection",
]);
export const showStatus = schema.enum("show_status", [
	"unknown",
	"finished",
	"airing",
	"planned",
]);
export const genres = schema.enum("genres", [
	"action",
	"adventure",
	"animation",
	"comedy",
	"crime",
	"documentary",
	"drama",
	"family",
	"fantasy",
	"history",
	"horror",
	"music",
	"mystery",
	"romance",
	"science-fiction",
	"thriller",
	"war",
	"western",
	"kids",
	"reality",
	"politics",
	"soap",
	"talk",
]);

export const shows = schema.table(
	"shows",
	{
		pk: integer().primaryKey().generatedAlwaysAsIdentity(),
		id: uuid().notNull().unique().defaultRandom(),
		slug: varchar({ length: 255 }).notNull(),
		kind: showKind().notNull(),
		genres: genres().array().notNull(),
		rating: jsonb().$type<Record<string, number>>().notNull().default({}),
		runtime: integer(),
		status: showStatus().notNull(),
		startAir: date(),
		endAir: date(),
		original: jsonb().$type<Original>().notNull(),
		backdrop: image(),

		collectionPk: integer().references((): AnyPgColumn => shows.pk, {
			onDelete: "set null",
		}),
		entriesCount: integer().notNull(),
		availableCount: integer().notNull().default(0),
		seasonsCount: integer().notNull().default(0),

		externalId: externalid(),

		createdAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp({ withTimezone: true, precision: 3 })
			.notNull()
			.$onUpdate(() => new Date()),
		nextRefresh: date().notNull(),
	},
	(t) => [
		unique("kind_slug").on(t.kind, t.slug),

		check("runtime_valid", sql`${t.runtime} >= 0`),

		index("kind").using("hash", t.kind),
		index("slug").on(t.slug),
		index("startAir").on(t.startAir),
		// prevent duplicated shows (with a different slug) for the main metadata providers
		uniqueIndex("show_tmdb_id").on(
			t.kind,
			sql`(${t.externalId} -> 'themoviedatabase' -> 0 ->> 'dataId')`,
		),
		uniqueIndex("show_tvdb_id").on(
			t.kind,
			sql`(${t.externalId} -> 'tvdb' -> 0 ->> 'dataId')`,
		),
		uniqueIndex("show_imdb_id").on(
			t.kind,
			sql`(${t.externalId} -> 'imdb' -> 0 ->> 'dataId')`,
		),
		// used to fill blurhash once images are downloaded
		index("show_original_poster_img").on(
			sql`(${t.original}['poster'] ->> 'id')`,
		),
		index("show_original_thumbnail_img").on(
			sql`(${t.original}['thumbnail'] ->> 'id')`,
		),
		index("show_original_banner_img").on(
			sql`(${t.original}['banner'] ->> 'id')`,
		),
		index("show_original_logo_img").on(sql`(${t.original}['logo'] ->> 'id')`),
		index("show_backdrop_img").on(sql`(${t.backdrop} ->> 'id')`),
	],
);

export const showTranslations = schema.table(
	"show_translations",
	{
		pk: integer()
			.notNull()
			.references(() => shows.pk, { onDelete: "cascade" }),
		language: language().notNull(),
		name: text().notNull(),
		description: text(),
		tagline: text(),
		aliases: text().array().notNull(),
		tags: text().array().notNull(),
		poster: image(),
		thumbnail: image(),
		banner: image(),
		logo: image(),
		trailerUrl: text(),
	},
	(t) => [
		primaryKey({ columns: [t.pk, t.language] }),
		index("name_trgm").using("gin", sql`${t.name} gin_trgm_ops`),
		index("tags").on(t.tags),
		index("show_poster_img").on(sql`(${t.poster} ->> 'id')`),
		index("show_thumbnail_img").on(sql`(${t.thumbnail} ->> 'id')`),
		index("show_banner_img").on(sql`(${t.banner} ->> 'id')`),
		index("show_logo_img").on(sql`(${t.logo} ->> 'id')`),
	],
);

export const showsRelations = relations(shows, ({ many }) => ({
	translations: many(showTranslations, { relationName: "show_translations" }),
	entries: many(entries, { relationName: "show_entries" }),
	seasons: many(seasons, { relationName: "show_seasons" }),
	studios: many(showStudioJoin, { relationName: "ssj_show" }),
	staff: many(roles, { relationName: "show_roles" }),
}));
export const showsTrRelations = relations(showTranslations, ({ one }) => ({
	show: one(shows, {
		relationName: "show_translations",
		fields: [showTranslations.pk],
		references: [shows.pk],
	}),
}));
