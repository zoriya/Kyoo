import { beforeAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { createMovie, editCollection, getCollection } from "tests/helpers";
import { expectStatus } from "tests/utils";
import { db } from "~/db";
import { shows } from "~/db/schema";
import { bubble } from "~/models/examples/bubble";
import { dune1984 } from "~/models/examples/dune-1984";
import { dune } from "~/models/examples/dune-2021";
import { duneCollection } from "~/models/examples/dune-collection";

const today = () => new Date().toISOString().split("T")[0];

beforeAll(async () => {
	await db.delete(shows);
});

describe("Collection seeding", () => {
	it("Can create a movie with a collection", async () => {
		const [resp, body] = await createMovie({
			...dune,
			collection: duneCollection,
		});
		expectStatus(resp, body).toBe(201);
		expect(body.id).toBeString();
		expect(body.slug).toBe("dune");
		expect(body.collection.slug).toBe("dune-collection");
	});

	it("New collections are due for a refresh", async () => {
		const [col] = await db
			.select({ nextRefresh: shows.nextRefresh })
			.from(shows)
			.where(eq(shows.slug, "dune-collection"));
		expect(col.nextRefresh).toBe(today());
	});

	it("Seeding an item keeps the collection's refresh date", async () => {
		await db
			.update(shows)
			.set({ nextRefresh: "2100-01-01" })
			.where(eq(shows.slug, "dune-collection"));
		const [resp, body] = await createMovie({
			...dune1984,
			collection: duneCollection,
		});
		expectStatus(resp, body).toBe(201);
		expect(body.collection.slug).toBe("dune-collection");

		const [col] = await db
			.select({ nextRefresh: shows.nextRefresh })
			.from(shows)
			.where(eq(shows.slug, "dune-collection"));
		expect(col.nextRefresh).toBe("2100-01-01");
	});

	it("Can update a collection", async () => {
		const [, existing] = await getCollection("dune-collection", {});
		const { slug: _, ...seed } = duneCollection;
		const [resp, body] = await editCollection(existing.id, {
			...seed,
			translations: {
				en: { ...seed.translations.en, name: "The Dune Saga" },
			},
		});
		expectStatus(resp, body).toBe(200);
		expect(body.id).toBe(existing.id);
		expect(body.slug).toBe("dune-collection");

		const [getResp, col] = await getCollection("dune-collection", {});
		expectStatus(getResp, col).toBe(200);
		expect(col.name).toBe("The Dune Saga");

		const [ret] = await db
			.select({ nextRefresh: shows.nextRefresh })
			.from(shows)
			.where(eq(shows.slug, "dune-collection"));
		expect(ret.nextRefresh > today()).toBeTrue();
	});

	it("Can't update an unknown collection", async () => {
		const { slug: _, ...seed } = duneCollection;
		const [resp, body] = await editCollection(crypto.randomUUID(), seed);
		expectStatus(resp, body).toBe(404);
	});

	it("Can rename a collection", async () => {
		const [, existing] = await getCollection("dune-collection", {});
		const { slug: _, ...seed } = duneCollection;
		const [resp, body] = await editCollection(existing.id, {
			...seed,
			slug: "dune-saga",
		});
		expectStatus(resp, body).toBe(200);
		expect(body.id).toBe(existing.id);
		expect(body.slug).toBe("dune-saga");

		const [getResp, col] = await getCollection("dune-saga", {});
		expectStatus(getResp, col).toBe(200);
		expect(col.id).toBe(existing.id);
	});

	it("Can't rename to an existing slug", async () => {
		const [movieResp, movie] = await createMovie({
			...bubble,
			collection: {
				...duneCollection,
				slug: "bubble-collection",
				externalId: { themoviedatabase: [{ dataId: "1", link: null }] },
			},
		});
		expectStatus(movieResp, movie).toBe(201);
		const { slug: _, ...seed } = duneCollection;
		const [resp, body] = await editCollection(movie.collection.id, {
			...seed,
			externalId: { themoviedatabase: [{ dataId: "1", link: null }] },
			slug: "dune-saga",
		});
		expectStatus(resp, body).toBe(409);
		expect(body.details.reason).toBe("slug");
	});
});
