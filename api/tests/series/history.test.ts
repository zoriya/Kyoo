import { beforeAll, describe, expect, it } from "bun:test";
import {
	addSeasonToHistory,
	addToHistory,
	createMovie,
	createSerie,
	getEntries,
	getHistory,
	getNews,
	getWatchlist,
	handlers,
} from "tests/helpers";
import { getJwtHeaders } from "tests/helpers/jwt";
import { expectStatus } from "tests/utils";
import { db } from "~/db";
import { entries, history, shows, videos } from "~/db/schema";
import { bubble, madeInAbyss, madeInAbyssVideo } from "~/models/examples";

beforeAll(async () => {
	await db.delete(shows);
	await db.delete(entries);
	await db.delete(videos);
	// create video beforehand to test linking
	await db.insert(videos).values(madeInAbyssVideo);
	let [ret, body] = await createSerie(madeInAbyss);
	expectStatus(ret, body).toBe(201);
	[ret, body] = await createMovie(bubble);
	expectStatus(ret, body).toBe(201);
});

const miaEntrySlug = `${madeInAbyss.slug}-s1e13`;

describe("Set & get history", () => {
	it("Add episodes & movie to history", async () => {
		let [resp, body] = await getHistory("me", {});
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(0);

		const [r, b] = await addToHistory("me", [
			{
				entry: miaEntrySlug,
				videoId: madeInAbyssVideo.id,
				percent: 58,
				time: 28 * 60 + 12,
				playedDate: new Date("2025-02-01"),
			},
			{
				entry: bubble.slug,
				videoId: null,
				percent: 100,
				time: 2 * 60,
				playedDate: new Date("2025-02-02"),
			},
		]);
		expectStatus(r, b).toBe(201);
		expect(b.inserted).toBe(2);

		[resp, body] = await getHistory("me", {});
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(2);
		expect(body.items[0].slug).toBe(bubble.slug);
		expect(body.items[0].progress).toMatchObject({
			percent: 100,
			time: 2 * 60,
		});
		expect(body.items[1].slug).toBe(miaEntrySlug);
		expect(body.items[1].progress).toMatchObject({
			percent: 58,
			videoId: madeInAbyssVideo.id,
		});
	});

	it("Create duplicated history entry", async () => {
		const [r, b] = await addToHistory("me", [
			{
				entry: miaEntrySlug!,
				videoId: madeInAbyssVideo.id,
				percent: 100,
				time: 38 * 60,
				playedDate: new Date("2025-02-03"),
			},
		]);
		expectStatus(r, b).toBe(201);
		expect(b.inserted).toBe(1);

		const [resp, body] = await getHistory("me", {});
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(3);
		expect(body.items[0].slug).toBe(miaEntrySlug);
		expect(body.items[0].progress).toMatchObject({
			percent: 100,
			videoId: madeInAbyssVideo.id,
		});
		expect(body.items[1].slug).toBe(bubble.slug);
		expect(body.items[1].progress).toMatchObject({
			percent: 100,
			time: 2 * 60,
		});
		expect(body.items[2].slug).toBe(miaEntrySlug);
		expect(body.items[2].progress).toMatchObject({
			percent: 58,
			videoId: madeInAbyssVideo.id,
		});
	});

	it("Return progress in /shows/:id/entries", async () => {
		const [resp, body] = await getEntries(madeInAbyss.slug, { langs: "en" });

		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(madeInAbyss.entries.length);
		expect(body.items[0].progress).toMatchObject({
			percent: 100,
			time: 38 * 60,
			videoId: madeInAbyssVideo.id,
			playedDate: "2025-02-03T00:00:00.000Z",
		});
	});

	it("Return progress in /news", async () => {
		const [resp, body] = await getNews({ langs: "en" });

		expectStatus(resp, body).toBe(200);
		const entry = body.items.find((x: any) => x.slug === miaEntrySlug);
		expect(entry.progress).toMatchObject({
			percent: 100,
			time: 38 * 60,
			videoId: madeInAbyssVideo.id,
			playedDate: "2025-02-03T00:00:00.000Z",
		});
	});

	// TODO: extras, unknowns

	it("Update watchlist", async () => {
		const [resp, body] = await getWatchlist("me", {});
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(2);
		// watching items before completed ones
		expect(body.items[0].slug).toBe(madeInAbyss.slug);
		expect(body.items[0].watchStatus).toMatchObject({
			status: "watching",
			seenCount: 1,
			startedAt: "2025-02-01T00:00:00.000Z",
		});
		expect(body.items[1].slug).toBe(bubble.slug);
		expect(body.items[1].watchStatus).toMatchObject({
			status: "completed",
			percent: 100,
			completedAt: "2025-02-02T00:00:00.000Z",
		});
	});

	it("Paginate history", async () => {
		let [resp, body] = await getHistory("me", { limit: 2 });
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(2);

		resp = await handlers.handle(
			new Request(body.next, { headers: await getJwtHeaders() }),
		);
		body = await resp.json();
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(1);
		expect(body.items[0].slug).toBe(miaEntrySlug);
		expect(body.items[0].progress).toMatchObject({ percent: 58 });
		expect(body.next).toBeNull();
	});

	it("Paginate watchlist", async () => {
		let [resp, body] = await getWatchlist("me", { limit: 1 });
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(1);
		expect(body.items[0].slug).toBe(madeInAbyss.slug);

		resp = await handlers.handle(
			new Request(body.next, { headers: await getJwtHeaders() }),
		);
		body = await resp.json();
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(1);
		expect(body.items[0].slug).toBe(bubble.slug);
	});

	it("Add season to history", async () => {
		let [resp, body] = await addSeasonToHistory(madeInAbyss.slug, 2);
		expectStatus(resp, body).toBe(201);
		const s2 = madeInAbyss.entries.filter(
			(x) => "seasonNumber" in x && x.seasonNumber === 2,
		);
		expect(body.inserted).toBe(s2.length);

		[resp, body] = await getEntries(madeInAbyss.slug, {
			filter: "seasonNumber eq 2",
			langs: "en",
		});
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(s2.length);
		for (const item of body.items) {
			expect(item.progress).toMatchObject({ percent: 100 });
		}

		// external entries are not part of the history
		[resp, body] = await getHistory("me", {});
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(3);
	});

	it("Add invalid season to history", async () => {
		const [resp, body] = await addSeasonToHistory(madeInAbyss.slug, 42);
		expectStatus(resp, body).toBe(404);
	});

	it("Keep newer progress over older one sent later", async () => {
		const progress = {
			entry: miaEntrySlug,
			videoId: madeInAbyssVideo.id,
			time: 0,
			playedDate: null,
		};
		let [resp, body] = await addToHistory("me", [{ ...progress, percent: 30 }]);
		expectStatus(resp, body).toBe(201);
		expect(body.inserted).toBe(1);

		// progress made offline an hour ago, synced now
		[resp, body] = await addToHistory("me", [
			{
				...progress,
				percent: 80,
				playedDate: new Date(Date.now() - 60 * 60 * 1000),
			},
		]);
		expectStatus(resp, body).toBe(201);
		expect(body.inserted).toBe(0);

		[resp, body] = await getHistory("me", {});
		expectStatus(resp, body).toBe(200);
		expect(body.items[0].slug).toBe(miaEntrySlug);
		expect(body.items[0].progress).toMatchObject({ percent: 30 });

		[resp, body] = await addToHistory("me", [{ ...progress, percent: 90 }]);
		expectStatus(resp, body).toBe(201);
		expect(body.inserted).toBe(0);

		[resp, body] = await getHistory("me", {});
		expectStatus(resp, body).toBe(200);
		expect(body.items[0].slug).toBe(miaEntrySlug);
		expect(body.items[0].progress).toMatchObject({ percent: 90 });
	});

	it("Don't duplicate concurrent progress", async () => {
		await db.delete(history);
		const rets = await Promise.all(
			[1, 2, 3, 4, 5].map((percent) =>
				addToHistory("me", [
					{
						entry: miaEntrySlug,
						videoId: madeInAbyssVideo.id,
						percent,
						time: 0,
						playedDate: null,
					},
				]),
			),
		);
		for (const [r, b] of rets) expectStatus(r, b).toBe(201);
		expect(rets.reduce((acc, [, b]) => acc + b.inserted, 0)).toBe(1);

		const [resp, body] = await getHistory("me", {});
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(1);
	});
});
