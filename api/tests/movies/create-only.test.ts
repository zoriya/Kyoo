import { beforeAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { expectStatus } from "tests/utils";
import { db } from "~/db";
import { shows, showTranslations, videos } from "~/db/schema";
import { madeInAbyss } from "~/models/examples";
import { dune } from "~/models/examples/dune-2021";
import type { SeedMovie } from "~/models/movie";
import {
	createMovie,
	createSerie,
	editMovie,
	getMovie,
	getSerie,
} from "../helpers";

// what the scanner creates from a search result while it fetches the metadata
const placeholder: SeedMovie = {
	slug: "dune",
	nextRefresh: "1970-01-01",
	originalLanguage: "en",
	genres: [],
	rating: {},
	status: "unknown",
	runtime: null,
	airDate: "2021-10-22",
	externalId: dune.externalId,
	translations: {
		fr: {
			name: "Dune (search)",
			description: null,
			tagline: null,
			aliases: [],
			tags: [],
			poster: null,
			thumbnail: null,
			banner: null,
			logo: null,
			trailer: null,
		},
	},
};

beforeAll(async () => {
	await db.delete(shows);
	await db.delete(videos);
});

describe("Movies are never overridden by a POST", () => {
	let id: string;

	it("Can create a movie", async () => {
		const [resp, body] = await createMovie(placeholder);
		expectStatus(resp, body).toBe(201);
		id = body.id;

		const [r, movie] = await getMovie(id, { langs: "fr" });
		expectStatus(r, movie).toBe(200);
		expect(movie.nextRefresh).toBe("1970-01-01");
		expect(movie.name).toBe("Dune (search)");
		expect(movie.isAvailable).toBe(false);
	});

	it("Same external id returns the existing one", async () => {
		const [resp, body] = await createMovie({
			...placeholder,
			slug: "dune-other",
		});
		expectStatus(resp, body).toBe(409);
		expect(body.details.id).toBe(id);
	});

	it("Updates remove outdated translations", async () => {
		const { slug, ...rest } = dune;
		const [resp, body] = await editMovie(id, { ...rest, videos: [] });
		expectStatus(resp, body).toBe(200);

		const [r, movie] = await getMovie(id, { langs: "en" });
		expectStatus(r, movie).toBe(200);
		expect(movie.nextRefresh).not.toBe("1970-01-01");
		expect(movie.name).toBe("Dune");

		const [pk] = await db
			.select({ pk: shows.pk })
			.from(shows)
			.where(eq(shows.id, id));
		const trans = await db
			.select({ language: showTranslations.language })
			.from(showTranslations)
			.where(eq(showTranslations.pk, pk.pk));
		expect(trans.map((x) => x.language)).toEqual(["en"]);
	});

	it("Never overrides an existing movie", async () => {
		const [resp, body] = await createMovie({ ...placeholder, externalId: {} });
		expectStatus(resp, body).toBe(409);
		expect(body.details).toMatchObject({ id, reason: "slug" });

		const [r, movie] = await getMovie(id, { langs: "en" });
		expectStatus(r, movie).toBe(200);
		expect(movie.genres).toEqual(dune.genres);
	});
});

describe("Series without entries", () => {
	it("Can create a serie without entries", async () => {
		const [resp, body] = await createSerie({
			slug: madeInAbyss.slug,
			nextRefresh: "1970-01-01",
			originalLanguage: "ja",
			genres: [],
			rating: {},
			status: "unknown",
			runtime: null,
			startAir: madeInAbyss.startAir,
			endAir: null,
			externalId: madeInAbyss.externalId,
			translations: {
				en: { ...placeholder.translations.fr, name: "Made in Abyss" },
			},
			seasons: [],
			entries: [],
		});
		expectStatus(resp, body).toBe(201);

		const [r, serie] = await getSerie(body.id, { langs: "en" });
		expectStatus(r, serie).toBe(200);
		expect(serie).toMatchObject({
			nextRefresh: "1970-01-01",
			name: "Made in Abyss",
			entriesCount: 0,
		});
	});
});
