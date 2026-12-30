import { t } from "elysia";
import { comment, type Prettify } from "~/utils";
import { Collection, SeedCollection } from "./collections";
import { Entry, SeedEntry, SeedExtra } from "./entry";
import { bubbleImages, madeInAbyss, registerExamples } from "./examples";
import { ShowRequest } from "./request";
import { SeedSeason } from "./season";
import { SeedStaff } from "./staff";
import { SeedStudio, Studio } from "./studio";
import {
	DbMetadata,
	ExternalId,
	Genre,
	Image,
	Language,
	Resource,
	SeedImage,
	TranslationRecord,
} from "./utils";
import { Original } from "./utils/original";
import { SerieWatchStatus } from "./watchlist";

export const SerieStatus = t.UnionEnum([
	"unknown",
	"finished",
	"airing",
	"planned",
]);
export type SerieStatus = typeof SerieStatus.static;

const BaseSerie = t.Object({
	genres: t.Array(Genre),
	rating: t.Record(t.String(), t.Integer({ minimum: 0, maximum: 100 }), {
		default: {},
		description:
			"Rating from various sources (0-100 scale). Keys are source names, values are ratings.",
	}),
	status: SerieStatus,
	runtime: t.Nullable(
		t.Number({
			minimum: 0,
			description: "Average runtime of all episodes (in minutes.)",
		}),
	),
	startAir: t.Nullable(t.String({ format: "date" })),
	endAir: t.Nullable(t.String({ format: "date" })),
	nextRefresh: t.Nullable(t.String({ format: "date" })),
	externalId: ExternalId(),
});

export const SerieTranslation = t.Object({
	name: t.String(),
	description: t.Nullable(t.String()),
	tagline: t.Nullable(t.String()),
	aliases: t.Array(t.String()),
	tags: t.Array(t.String()),

	poster: t.Nullable(Image),
	thumbnail: t.Nullable(Image),
	banner: t.Nullable(Image),
	logo: t.Nullable(Image),
	trailerUrl: t.Nullable(t.String()),
});
export type SerieTranslation = typeof SerieTranslation.static;

export const Serie = t.Composite([
	Resource(),
	SerieTranslation,
	BaseSerie,
	DbMetadata,
	t.Object({
		original: Original,
		backdrop: t.Nullable(Image),
		entriesCount: t.Integer({
			description: "The number of episodes in this serie",
		}),
		availableCount: t.Integer({
			description: "The number of episodes that can be played right away",
		}),
		seasonsCount: t.Integer({
			description: "The number of seasons in this serie (excluding specials)",
		}),
		watchStatus: t.Nullable(SerieWatchStatus),
		request: t.Optional(
			t.Nullable({
				...ShowRequest,
				description: "Null if nobody requested it.",
			}),
		),
	}),
]);
export type Serie = Prettify<typeof Serie.static>;

export const FullSerie = t.Intersect([
	// we need the kind because /shows/random can redirect to /series/:id
	t.Object({
		kind: t.Literal("serie"),
	}),
	Serie,
	t.Object({
		translations: t.Optional(TranslationRecord(SerieTranslation)),
		collection: t.Optional(t.Nullable(Collection)),
		studios: t.Optional(t.Array(Studio)),
		firstEntry: t.Optional(t.Nullable(Entry)),
		nextEntry: t.Optional(t.Nullable(Entry)),
	}),
]);
export type FullSerie = Prettify<typeof FullSerie.static>;

export const SeedSerie = t.Composite([
	t.Omit(BaseSerie, ["nextRefresh"]),
	t.Object({
		slug: t.String({ format: "slug" }),
		nextRefresh: t.Optional(
			t.String({
				format: "date",
				description: comment`
					When the metadata of this serie should be refreshed.
					Defaults to a guess based on its air dates.
				`,
			}),
		),
		originalLanguage: Language({
			description: "The language code this serie was made in.",
		}),
		backdrop: t.Optional(t.Nullable(SeedImage)),
		translations: TranslationRecord(
			t.Composite([
				t.Omit(SerieTranslation, [
					"poster",
					"thumbnail",
					"banner",
					"logo",
					"trailerUrl",
				]),
				t.Object({
					poster: t.Nullable(SeedImage),
					thumbnail: t.Nullable(SeedImage),
					banner: t.Nullable(SeedImage),
					logo: t.Nullable(SeedImage),
					trailer: t.Nullable(SeedImage),
					latinName: t.Optional(Original.properties.latinName),
				}),
			]),
		),
		seasons: t.Array(SeedSeason),
		entries: t.Array(SeedEntry),
		extras: t.Optional(t.Array(SeedExtra, { default: [] })),
		collection: t.Optional(t.Nullable(SeedCollection)),
		studios: t.Optional(t.Array(SeedStudio, { default: [] })),
		staff: t.Optional(t.Array(SeedStaff, { default: [] })),
	}),
]);
export type SeedSerie = typeof SeedSerie.static;

registerExamples(Serie, {
	...madeInAbyss,
	...madeInAbyss.translations.en,
	...bubbleImages,
	backdrop: bubbleImages.thumbnail,
});
