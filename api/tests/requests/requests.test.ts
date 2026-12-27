import { beforeAll, describe, expect, it } from "bun:test";
import { expectStatus } from "tests/utils";
import { db } from "~/db";
import { profiles, shows, videos } from "~/db/schema";
import {
	bubble,
	bubbleVideo,
	madeInAbyss,
	madeInAbyssVideo,
} from "~/models/examples";
import { dune, duneVideo } from "~/models/examples/dune-2021";
import {
	createMovie,
	createRequest,
	createSerie,
	createVideo,
	deleteRequest,
	editRequest,
	getMovie,
	getSerie,
	getShows,
} from "../helpers";

const admin = "39158be0-3f59-4c45-b00d-d25b3bc2b884";
const userPerms = ["core.read", "requests.read", "requests.create"];
const alice = {
	sub: "4b2ff16b-0b52-4a4c-9a0f-6d1c3c7f6a01",
	username: "alice",
	permissions: userPerms,
};
const bob = {
	sub: "5c3a0e2d-1b63-4b5d-8b1e-7e2d4d8a7b02",
	username: "bob",
	permissions: userPerms,
};
const carol = {
	sub: "6d4b1f3e-2c74-4c6e-9c2f-8f3e5e9b8c03",
	username: "carol",
	permissions: userPerms,
};

beforeAll(async () => {
	await db.delete(shows);
	await db.delete(videos);
	await db.delete(profiles);
	let [ret, body] = await createMovie({ ...bubble, videos: [] });
	expectStatus(ret, body).toBe(201);
	[ret, body] = await createMovie({ ...dune, videos: [] });
	expectStatus(ret, body).toBe(201);
	[ret, body] = await createSerie({
		...madeInAbyss,
		entries: madeInAbyss.entries.map((x) => ({ ...x, videos: [] })),
	});
	expectStatus(ret, body).toBe(201);
});

describe("Requests", () => {
	it("Request a movie", async () => {
		const [resp, body] = await createRequest("movies", bubble.slug, {}, alice);
		expectStatus(resp, body).toBe(201);
		expect(body).toMatchObject([{ seasonNumber: null, status: "pending" }]);
		expect(body[0].pk).toBeUndefined();
	});

	it("Requesting twice is idempotent", async () => {
		const [resp, body] = await createRequest("movies", bubble.slug, {}, alice);
		expectStatus(resp, body).toBe(200);

		const [r, b] = await getMovie(bubble.slug, {
			with: ["request"],
			user: alice,
		});
		expectStatus(r, b).toBe(200);
		expect(b.request.items).toMatchObject([{ votes: 1, mine: true }]);
	});

	it("Another user upvotes", async () => {
		const [resp, body] = await createRequest("movies", bubble.slug, {}, bob);
		expectStatus(resp, body).toBe(201);
		expect(body).toMatchObject([{ status: "pending" }]);

		const [r, b] = await getMovie(bubble.slug, {
			with: ["request"],
			user: bob,
		});
		expectStatus(r, b).toBe(200);
		expect(b.request.items).toMatchObject([{ votes: 2, mine: true }]);
	});

	it("Admins see who requested", async () => {
		const [resp, body] = await getShows({
			with: ["request"],
			filter: "requestStatus eq pending",
		});
		expectStatus(resp, body).toBe(200);
		expect(body.items.map((x: any) => x.slug)).toEqual([bubble.slug]);
		const [req] = body.items[0].request.items;
		expect(req.mine).toBe(false);
		expect(req.users).toMatchObject([
			{ id: alice.sub, username: "alice" },
			{ id: bob.sub, username: "bob" },
		]);
		expect(req.users[0].requestedAt).toBeString();
	});

	it("Users can't see who requested", async () => {
		const [resp, body] = await getMovie(bubble.slug, {
			with: ["request"],
			user: alice,
		});
		expectStatus(resp, body).toBe(200);
		expect(body.request.items[0].mine).toBe(true);
		expect(body.request.items[0].users).toBeUndefined();
	});

	it("Shows nobody requested have a null request", async () => {
		const [resp, body] = await getMovie(dune.slug, { with: ["request"] });
		expectStatus(resp, body).toBe(200);
		expect(body.request).toBeNull();
	});

	it("Users can't approve", async () => {
		const [resp, body] = await editRequest(
			"movies",
			bubble.slug,
			{ status: "approved" },
			alice,
		);
		expectStatus(resp, body).toBe(403);
	});

	it("Approve a request", async () => {
		const [resp, body] = await editRequest("movies", bubble.slug, {
			status: "approved",
			externalId: { seerr: "12" },
		});
		expectStatus(resp, body).toBe(200);
		expect(body).toMatchObject([
			{
				status: "approved",
				decidedBy: { id: admin, username: "test-username" },
				votes: 2,
				externalId: { seerr: "12" },
			},
		]);
		expect(body[0].decidedAt).toBeString();
		expect(body[0].show).toBeUndefined();
	});

	it("Set external ids without changing the status", async () => {
		const [resp, body] = await editRequest("movies", bubble.slug, {
			externalId: { other: "1" },
		});
		expectStatus(resp, body).toBe(200);
		expect(body).toMatchObject([
			{ status: "approved", externalId: { seerr: "12", other: "1" } },
		]);
	});

	it("New voters inherit the status", async () => {
		const [resp, body] = await createRequest("movies", bubble.slug, {}, carol);
		expectStatus(resp, body).toBe(201);
		expect(body).toMatchObject([{ status: "approved" }]);
	});

	it("Remove a vote", async () => {
		let [resp, body] = await deleteRequest("movies", bubble.slug, {}, carol);
		expectStatus(resp, body).toBe(204);
		[resp, body] = await deleteRequest("movies", bubble.slug, {}, carol);
		expectStatus(resp, body).toBe(404);

		[resp, body] = await getMovie(bubble.slug, {
			with: ["request"],
			user: alice,
		});
		expectStatus(resp, body).toBe(200);
		expect(body.request.items[0].votes).toBe(2);
	});

	it("Request seasons", async () => {
		let [resp, body] = await createRequest(
			"series",
			madeInAbyss.slug,
			{ seasons: [2, 1, 2] },
			alice,
		);
		expectStatus(resp, body).toBe(201);
		expect(body).toMatchObject([
			{ seasonNumber: 1, status: "pending" },
			{ seasonNumber: 2, status: "pending" },
		]);

		[resp, body] = await createRequest(
			"movies",
			bubble.slug,
			{ seasons: [1] },
			alice,
		);
		expectStatus(resp, body).toBe(422);

		// specials can't be requested
		[resp, body] = await createRequest(
			"series",
			madeInAbyss.slug,
			{ seasons: [0] },
			alice,
		);
		expectStatus(resp, body).toBe(422);
	});

	it("Each season has its own decision", async () => {
		let [resp, body] = await editRequest("series", madeInAbyss.slug, {
			seasons: [2],
			status: "approved",
		});
		expectStatus(resp, body).toBe(200);
		expect(body).toMatchObject([{ seasonNumber: 2, status: "approved" }]);

		[resp, body] = await createRequest(
			"series",
			madeInAbyss.slug,
			{ seasons: [2, 3] },
			bob,
		);
		expectStatus(resp, body).toBe(201);
		expect(body).toMatchObject([
			{ seasonNumber: 2, status: "approved" },
			{ seasonNumber: 3, status: "pending" },
		]);

		[resp, body] = await getSerie(madeInAbyss.slug, {
			with: ["request"],
			user: bob,
		});
		expectStatus(resp, body).toBe(200);
		expect(body.request.items).toMatchObject([
			{ seasonNumber: 1, status: "pending", votes: 1, mine: false },
			{ seasonNumber: 2, status: "approved", votes: 2, mine: true },
			{ seasonNumber: 3, status: "pending", votes: 1, mine: true },
		]);
		// alice & bob voted for multiple seasons but only count once
		expect(body.request.votes).toBe(2);
		expect(body.request.requestedAt).toBeString();
	});

	it("Filter & sort requested shows", async () => {
		let [resp, body] = await getShows({
			with: ["request"],
			filter: "requestStatus eq approved",
			sort: "slug",
		});
		expectStatus(resp, body).toBe(200);
		expect(body.items.map((x: any) => x.slug)).toEqual([
			bubble.slug,
			madeInAbyss.slug,
		]);

		[resp, body] = await getShows({
			filter: "requested eq true",
			sort: "slug",
			with: ["request"],
			user: bob,
		});
		expectStatus(resp, body).toBe(200);
		expect(body.items.map((x: any) => x.slug)).toEqual([
			bubble.slug,
			madeInAbyss.slug,
		]);

		// the default test user (admin) didn't request anything
		[resp, body] = await getShows({ filter: "requested eq true" });
		expectStatus(resp, body).toBe(200);
		expect(body.items).toBeArrayOfSize(0);

		// each user counts once, even if they requested multiple seasons
		await createRequest("series", madeInAbyss.slug, { seasons: [1] }, carol);
		[resp, body] = await getShows({
			with: ["request"],
			sort: "-requestVotes",
			limit: 1,
		});
		expectStatus(resp, body).toBe(200);
		expect(body.items.map((x: any) => x.slug)).toEqual([madeInAbyss.slug]);
		expect(body.next).toBeString();

		[resp, body] = await getShows({
			with: ["request"],
			sort: "-requestVotes",
			limit: 1,
			after: new URL(body.next).searchParams.get("after")!,
		});
		expectStatus(resp, body).toBe(200);
		expect(body.items.map((x: any) => x.slug)).toEqual([bubble.slug]);
	});

	it("Sorting by request needs the request relation", async () => {
		const [resp, body] = await getShows({ sort: "-requestVotes" });
		expectStatus(resp, body).toBe(422);
	});

	it("Request on behalf of someone", async () => {
		let [resp, body] = await createRequest(
			"movies",
			dune.slug,
			{ user: carol.sub },
			alice,
		);
		expectStatus(resp, body).toBe(403);

		[resp, body] = await createRequest("movies", dune.slug, {
			user: carol.sub,
			externalId: { seerr: "13" },
		});
		expectStatus(resp, body).toBe(201);
		expect(body).toMatchObject([{ externalId: { seerr: "13" } }]);
	});

	it("Removing the last vote of a pending request deletes it", async () => {
		const [resp, body] = await deleteRequest("movies", dune.slug, {
			user: carol.sub,
		});
		expectStatus(resp, body).toBe(204);

		const [r, b] = await getMovie(dune.slug, { with: ["request"] });
		expectStatus(r, b).toBe(200);
		expect(b.request).toBeNull();
	});

	it("Guests can't request", async () => {
		const [resp, body] = await createRequest(
			"movies",
			bubble.slug,
			{},
			{
				sub: "00000000-0000-0000-0000-000000000000",
				permissions: userPerms,
			},
		);
		expectStatus(resp, body).toBe(401);
	});

	it("Becomes available once a video is linked", async () => {
		const [resp, body] = await createVideo({
			...bubbleVideo,
			for: [{ movie: bubble.slug }],
		});
		expectStatus(resp, body).toBe(201);

		const [r, b] = await getMovie(bubble.slug, { with: ["request"] });
		expectStatus(r, b).toBe(200);
		expect(b.request.items).toMatchObject([{ status: "available" }]);
	});

	it("Seasons become available one by one", async () => {
		let [resp, body] = await createRequest(
			"series",
			madeInAbyss.slug,
			{},
			carol,
		);
		expectStatus(resp, body).toBe(201);
		expect(body.map((x: any) => x.seasonNumber)).toEqual([1, 2]);

		[resp, body] = await createVideo({
			...madeInAbyssVideo,
			rendering: "mia-s1",
			for: [{ serie: madeInAbyss.slug, season: 1, episode: 13 }],
		});
		expectStatus(resp, body).toBe(201);

		const [r, b] = await getSerie(madeInAbyss.slug, { with: ["request"] });
		expectStatus(r, b).toBe(200);
		expect(b.request.items).toMatchObject([
			{ seasonNumber: 1, status: "available" },
			{ seasonNumber: 2, status: "approved" },
			{ seasonNumber: 3, status: "pending" },
		]);
	});

	it("Can't request something available", async () => {
		const [resp, body] = await createVideo({
			...duneVideo,
			for: [{ movie: dune.slug }],
		});
		expectStatus(resp, body).toBe(201);

		let [r, b] = await createRequest("movies", dune.slug, {}, alice);
		expectStatus(r, b).toBe(409);

		[r, b] = await createRequest(
			"series",
			madeInAbyss.slug,
			{ seasons: [1, 3] },
			carol,
		);
		expectStatus(r, b).toBe(409);
		expect(b.details).toEqual({ availableSeasons: [1] });

		[r, b] = await createRequest(
			"series",
			madeInAbyss.slug,
			{ seasons: null },
			carol,
		);
		expectStatus(r, b).toBe(200);
		expect(b.map((x: any) => x.seasonNumber)).toEqual([2]);
	});

	it("Remove some seasons", async () => {
		let [resp, body] = await deleteRequest(
			"series",
			madeInAbyss.slug,
			{ seasons: [3] },
			bob,
		);
		expectStatus(resp, body).toBe(204);

		[resp, body] = await getSerie(madeInAbyss.slug, {
			with: ["request"],
			user: bob,
		});
		expectStatus(resp, body).toBe(200);
		expect(body.request.items).toMatchObject([
			{ seasonNumber: 1, mine: false },
			{ seasonNumber: 2, mine: true },
		]);
	});
});
