import { beforeAll, describe, expect, it } from "bun:test";
import {
	createSerie,
	createVideo,
	getEntries,
	getSeasons,
} from "tests/helpers";
import { expectStatus } from "tests/utils";
import { db } from "~/db";
import { shows, videos } from "~/db/schema";
import { madeInAbyss as base, madeInAbyssVideo } from "~/models/examples";

// make a copy so we can add a specials season.
const madeInAbyss = JSON.parse(JSON.stringify(base)) as typeof base;
madeInAbyss.seasons.push({ ...madeInAbyss.seasons[0], seasonNumber: 0 });

beforeAll(async () => {
	await db.delete(shows);
	await db.delete(videos);
	const [_, vid] = await createVideo(madeInAbyssVideo);
	for (const entry of madeInAbyss.entries.filter((x) => x.videos?.length))
		entry.videos = [vid[0].id];
	await createSerie(madeInAbyss);
});

describe("Get seasons", () => {
	it("Invalid slug", async () => {
		const [resp, body] = await getSeasons("sotneuhn", { langs: "en" });

		expectStatus(resp, body).toBe(404);
		expect(body).toMatchObject({
			status: 404,
			message: expect.any(String),
		});
	});
	it("Default sort order", async () => {
		const [resp, body] = await getSeasons(madeInAbyss.slug, { langs: "en" });

		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(madeInAbyss.seasons.length);
		expect(body.items.map((x: any) => x.seasonNumber)).toEqual([1, 2, 0]);
	});
	it("Paginate with specials last", async () => {
		const [resp, body] = await getSeasons(madeInAbyss.slug, {
			langs: "en",
			limit: 2,
		});

		expectStatus(resp, body).toBe(200);
		expect(body.items.map((x: any) => x.seasonNumber)).toEqual([1, 2]);
		const [resp2, body2] = await getSeasons(madeInAbyss.slug, {
			langs: "en",
			limit: 2,
			after: new URL(body.next).searchParams.get("after")!,
		});
		expectStatus(resp2, body2).toBe(200);
		expect(body2.items.map((x: any) => x.seasonNumber)).toEqual([0]);
	});
	it("Start order", async () => {
		const [resp, body] = await getSeasons(madeInAbyss.slug, { langs: "en" });

		expectStatus(resp, body).toBe(200);
		expect(body.items.map((x: any) => x.startOrder)).toEqual([13, 14, null]);
	});
	it("Specials & movies have the season they are played in", async () => {
		const [resp, body] = await getEntries(madeInAbyss.slug, {
			langs: "en",
			filter: "kind ne episode",
		});

		expectStatus(resp, body).toBe(200);
		expect(
			body.items.map((x: any) => [x.slug, x.seasonNumber, x.number ?? null]),
		).toEqual([
			["made-in-abyss-sp3", 1, 3],
			["made-in-abyss-dawn-of-the-deep-soul", 1, null],
		]);
	});
	it("Seasons count movies & specials", async () => {
		const [resp, body] = await getSeasons(madeInAbyss.slug, { langs: "en" });

		expectStatus(resp, body).toBe(200);
		expect(body.items[2]).toMatchObject({
			seasonNumber: 0,
			entriesCount: 2,
			availableCount: 0,
		});
		expect(body.items[0]).toMatchObject({
			seasonNumber: 1,
			entriesCount: 1,
			availableCount: 1,
		});
	});
	it("Filter entries of specials", async () => {
		const [resp, body] = await getEntries(madeInAbyss.slug, {
			langs: "en",
			filter: "seasonNumber eq 0",
		});

		expectStatus(resp, body).toBe(200);
		expect(body.items.map((x: any) => x.slug)).toEqual([
			"made-in-abyss-sp3",
			"made-in-abyss-dawn-of-the-deep-soul",
		]);
	});
});
