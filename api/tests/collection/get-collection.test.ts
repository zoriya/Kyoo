import { beforeAll, describe, expect, it } from "bun:test";
import { createMovie, createSerie, getCollection } from "tests/helpers";
import { expectStatus } from "tests/utils";
import { db } from "~/db";
import { shows, videos } from "~/db/schema";
import { madeInAbyss, madeInAbyssVideo } from "~/models/examples";
import { bubble } from "~/models/examples/bubble";
import { dune1984, dune1984Video } from "~/models/examples/dune-1984";
import { dune, duneVideo } from "~/models/examples/dune-2021";
import { duneCollection } from "~/models/examples/dune-collection";

const abyssCollection = {
	...duneCollection,
	slug: "abyss-collection",
	externalId: {},
};
const emptyCollection = {
	...duneCollection,
	slug: "empty-collection",
	externalId: {},
};

beforeAll(async () => {
	await db.delete(shows);
	await db.delete(videos);
	await db.insert(videos).values([duneVideo, dune1984Video, madeInAbyssVideo]);
	for (const movie of [
		{ ...dune, collection: duneCollection },
		{ ...dune1984, collection: duneCollection },
		{ ...bubble, videos: [], collection: emptyCollection },
	]) {
		const [resp, body] = await createMovie(movie);
		expectStatus(resp, body).toBe(201);
	}
	const [resp, body] = await createSerie({
		...madeInAbyss,
		collection: abyssCollection,
	});
	expectStatus(resp, body).toBe(201);
});

describe("Get collection", () => {
	it("Without firstShow", async () => {
		const [resp, body] = await getCollection(duneCollection.slug, {
			langs: "en",
		});

		expectStatus(resp, body).toBe(200);
		expect(body.firstShow).toBeUndefined();
	});
	it("With firstShow (movie)", async () => {
		const [resp, body] = await getCollection(duneCollection.slug, {
			langs: "en",
			with: ["firstShow"],
		});

		expectStatus(resp, body).toBe(200);
		expect(body.firstShow.kind).toBe("movie");
		expect(body.firstShow.slug).toBe(dune1984.slug);
		expect(body.firstShow.name).toBe(dune1984.translations.en.name);
		expect(body.firstShow.videos).toBeArrayOfSize(1);
		expect(body.firstShow.videos[0].id).toBe(dune1984Video.id);
	});
	it("With firstShow (serie)", async () => {
		const [resp, body] = await getCollection(abyssCollection.slug, {
			langs: "en",
			with: ["firstShow"],
		});

		expectStatus(resp, body).toBe(200);
		expect(body.firstShow.kind).toBe("serie");
		expect(body.firstShow.slug).toBe(madeInAbyss.slug);
		expect(body.firstShow.firstEntry.slug).toBe("made-in-abyss-s1e13");
		expect(body.firstShow.firstEntry.videos).toBeArrayOfSize(1);
	});
	it("With firstShow but nothing available", async () => {
		const [resp, body] = await getCollection(emptyCollection.slug, {
			langs: "en",
			with: ["firstShow"],
		});

		expectStatus(resp, body).toBe(200);
		expect(body.firstShow).toBeNull();
	});
});
