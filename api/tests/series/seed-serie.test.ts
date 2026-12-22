import { beforeAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { expectStatus } from "tests/utils";
import { db } from "~/db";
import { entries, seasons, shows, videos } from "~/db/schema";
import { madeInAbyss, madeInAbyssVideo } from "~/models/examples";
import { createSerie, editSerie } from "../helpers";

beforeAll(async () => {
	await db.delete(shows);
	await db.delete(videos);
});

describe("Serie seeding", () => {
	it("Can create a serie with seasons and episodes", async () => {
		// create video beforehand to test linking
		await db.insert(videos).values(madeInAbyssVideo);
		const [resp, body] = await createSerie(madeInAbyss);

		expectStatus(resp, body).toBe(201);
		expect(body.id).toBeString();
		expect(body.slug).toBe("made-in-abyss");

		const ret = await db.query.shows.findFirst({
			where: eq(shows.id, body.id),
			with: {
				seasons: { orderBy: seasons.seasonNumber },
				entries: {
					with: {
						translations: true,
						evj: { with: { video: true } },
					},
				},
			},
		});

		expect(ret).not.toBeNull();
		expect(ret!.seasons).toBeArrayOfSize(2);
		expect(ret!.seasons[0].slug).toBe("made-in-abyss-s1");
		expect(ret!.seasons[1].slug).toBe("made-in-abyss-s2");
		expect(ret!.entries).toBeArrayOfSize(
			madeInAbyss.entries.length + madeInAbyss.extras.length,
		);

		const { videos: _, ...ep13 } = madeInAbyss.entries.find(
			(x) => x.order === 13,
		)!;
		expect(ret!.entries.find((x) => x.order === 13)).toMatchObject({
			...ep13,
			slug: "made-in-abyss-s1e13",
			thumbnail: { source: ep13.thumbnail },
			translations: [
				{
					language: "en",
					...ep13.translations.en,
				},
			],
			evj: [
				expect.objectContaining({
					slug: `${madeInAbyss.slug}-s1e13`,
					video: expect.objectContaining({ path: madeInAbyssVideo.path }),
				}),
			],
		});

		const { number, ...special } = madeInAbyss.entries.find(
			(x) => x.kind === "special",
		)!;
		expect(ret!.entries.find((x) => x.kind === "special")).toMatchObject({
			...special,
			slug: "made-in-abyss-sp3",
			episodeNumber: number,
			thumbnail: { source: special.thumbnail },
			translations: [
				{
					language: "en",
					...special.translations.en,
				},
			],
		});

		const movie = madeInAbyss.entries.find((x) => x.kind === "movie")!;
		expect(ret!.entries.find((x) => x.kind === "movie")).toMatchObject({
			...movie,
			thumbnail: { source: movie.thumbnail },
			translations: [
				{
					language: "en",
					...movie.translations.en,
					poster: { source: movie.translations.en.poster },
				},
			],
		});

		const { name, video, kind, ...extra } = madeInAbyss.extras[0];
		expect(ret!.entries.find((x) => x.kind === "extra")).toMatchObject({
			...extra,
			extraKind: kind,
			translations: [
				{
					language: "extra",
					name,
				},
			],
		});
	});

	it("Can create a serie with quotes", async () => {
		await db.delete(entries);
		const [resp, body] = await createSerie({
			...madeInAbyss,
			slug: "quote-test",
			externalId: {},
			studios: [
				{
					...madeInAbyss.studios[0],
					slug: "quote-studio",
					translations: {
						en: {
							...madeInAbyss.studios[0].translations.en,
							name: `Studio"d'Abyss`,
						},
					},
				},
			],
			seasons: [
				{
					...madeInAbyss.seasons[0],
					translations: {
						en: {
							...madeInAbyss.seasons[0].translations.en,
							name: "Season'1",
						},
					},
				},
				{
					...madeInAbyss.seasons[1],
					translations: {
						en: {
							...madeInAbyss.seasons[0].translations.en,
							name: 'Season"2',
							description: `This's """""quote, idk'''''`,
						},
					},
				},
			],
		});

		expectStatus(resp, body).toBe(201);
		expect(body.id).toBeString();
		expect(body.slug).toBe("quote-test");

		const ret = await db.query.shows.findFirst({
			where: eq(shows.id, body.id),
			with: {
				seasons: {
					orderBy: seasons.seasonNumber,
					with: { translations: true },
				},
				studios: { with: { studio: { with: { translations: true } } } },
				entries: {
					with: {
						translations: true,
						evj: { with: { video: true } },
					},
				},
			},
		});

		expect(ret).not.toBeNull();
		expect(ret!.seasons).toBeArrayOfSize(2);
		expect(ret!.seasons[0].translations[0].name).toBe("Season'1");
		expect(ret!.seasons[1].translations[0].name).toBe('Season"2');
		expect(ret!.studios).toBeArrayOfSize(1);
		expect(ret!.studios[0].studio.translations[0].name).toBe(`Studio"d'Abyss`);
		expect(ret!.entries).toBeArrayOfSize(
			madeInAbyss.entries.length + madeInAbyss.extras.length,
		);
	});

	it("Same external id but different slug conflicts", async () => {
		const [existing] = await db
			.select()
			.from(shows)
			.where(eq(shows.slug, madeInAbyss.slug))
			.limit(1);
		expect(existing).not.toBeUndefined();

		const [resp, body] = await createSerie({
			...madeInAbyss,
			slug: "made-in-abyss-2017",
		});
		expectStatus(resp, body).toBe(409);
		expect(body.details).toMatchObject({
			id: existing.id,
			slug: madeInAbyss.slug,
			reason: "externalId",
		});
	});

	it("Rename via PUT", async () => {
		const [existing] = await db
			.select()
			.from(shows)
			.where(eq(shows.slug, madeInAbyss.slug))
			.limit(1);

		const [resp, body] = await editSerie(existing.id, {
			...madeInAbyss,
			slug: "mia",
		});
		expectStatus(resp, body).toBe(200);
		expect(body.id).toBe(existing.id);
		expect(body.slug).toBe("mia");
		expect(body.seasons).toContainEqual(
			expect.objectContaining({ slug: "mia-s1" }),
		);

		const ret = await db.query.shows.findFirst({
			where: eq(shows.id, existing.id),
			with: { seasons: true, entries: true },
		});
		expect(ret!.seasons).toBeArrayOfSize(madeInAbyss.seasons.length);
		expect(ret!.seasons.every((x) => x.slug.startsWith("mia-"))).toBe(true);
		const episodes = ret!.entries.filter(
			(x) => x.kind === "episode" || x.kind === "special",
		);
		expect(episodes).toBeArrayOfSize(
			madeInAbyss.entries.filter(
				(x) => x.kind === "episode" || x.kind === "special",
			).length,
		);
		expect(episodes.every((x) => x.slug.startsWith("mia-"))).toBe(true);
	});
});
