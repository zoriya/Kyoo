import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
} from "bun:test";
import { SignJWT } from "jose";
import { WebhookAsymmetric } from "standardwebhooks";
import { createMovie, setMovieStatus } from "tests/helpers";
import { buildUrl, expectStatus } from "tests/utils";
import { handlers } from "~/base";
import { db } from "~/db";
import { shows, videos, webhookDeliveries, webhooks } from "~/db/schema";
import { bubble } from "~/models/examples";
import { createWebhookKey, processWebhooks, syncEnvWebhooks } from "~/webhooks";

const received: { headers: Headers; body: string }[] = [];
let respond = 200;
const receiver = Bun.serve({
	port: 0,
	fetch: async (req) => {
		received.push({ headers: req.headers, body: await req.text() });
		return new Response(null, { status: respond });
	},
});
const url = `http://localhost:${receiver.port}/hook`;

const jwt = async (permissions: string[]) => ({
	Authorization: `Bearer ${await new SignJWT({
		sub: "39158be0-3f59-4c45-b00d-d25b3bc2b884",
		sid: "04ac7ecc-255b-481d-b0c8-537c1578e3d5",
		username: "test-username",
		permissions,
	})
		.setProtectedHeader({ alg: "HS256" })
		.setIssuedAt()
		.setIssuer(process.env.JWT_ISSUER!)
		.setExpirationTime("2h")
		.sign(new TextEncoder().encode(process.env.JWT_SECRET))}`,
});

const req = async (
	method: string,
	route: string,
	body?: object,
	permissions = ["webhooks.read", "webhooks.write"],
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(route), {
			method,
			body: body ? JSON.stringify(body) : undefined,
			headers: {
				"Content-Type": "application/json",
				...(await jwt(permissions)),
			},
		}),
	);
	return [resp, await resp.json()] as const;
};

const deliver = async () => {
	const release = await processWebhooks(true);
	release();
	return received
		.splice(0)
		.map((x) => ({ ...x, raw: x.body, body: JSON.parse(x.body) }));
};

let hook: { id: string };

beforeAll(async () => {
	await createWebhookKey();
	await db.delete(webhooks);
	await db.delete(shows);
	await db.delete(videos);
});

afterAll(async () => {
	await db.delete(webhooks);
	receiver.stop();
});

beforeEach(() => {
	respond = 200;
	received.length = 0;
});

describe("Webhooks", () => {
	it("Need permissions", async () => {
		let [resp, body] = await req("GET", "webhooks", undefined, ["core.read"]);
		expectStatus(resp, body).toBe(403);
		[resp, body] = await req("POST", "webhooks", { name: "test", url }, [
			"webhooks.read",
		]);
		expectStatus(resp, body).toBe(403);
	});

	it("Create & list", async () => {
		let [resp, body] = await req("POST", "webhooks", { name: "test", url });
		expectStatus(resp, body).toBe(201);
		expect(body).toMatchObject({ name: "test", url, kinds: null });
		hook = body;

		[resp, body] = await req("POST", "webhooks", { name: "test", url });
		expectStatus(resp, body).toBe(409);
		// names are endpoint ids, they can't contain dots
		[resp, body] = await req("POST", "webhooks", { name: "my.hook", url });
		expectStatus(resp, body).toBe(422);

		[resp, body] = await req("GET", "webhooks");
		expectStatus(resp, body).toBe(200);
		expect(body.items).toEqual([
			expect.objectContaining({ id: hook.id, name: "test", source: "custom" }),
		]);
		expect(body.items[0].pk).toBeUndefined();
	});

	it("Send signed events", async () => {
		const [resp, body] = await createMovie({
			...bubble,
			collection: null,
			studios: [],
			staff: [],
		});
		expectStatus(resp, body).toBe(201);

		const [ret] = await deliver();
		expect(ret.body).toEqual({
			action: "created",
			kind: "movie",
			id: body.id,
			slug: bubble.slug,
		});

		// any user can read the public key
		const [keyResp, keyBody] = await req(
			"GET",
			"webhooks/public-key",
			undefined,
			[],
		);
		expectStatus(keyResp, keyBody).toBe(200);
		expect(keyBody.publicKey).toStartWith("whpk_");

		// receivers can verify it with the official lib, the endpoint id is the webhook's name
		expect(
			new WebhookAsymmetric("test", [keyBody.publicKey]).verify(
				ret.raw,
				Object.fromEntries(ret.headers),
			),
		).toEqual(ret.body);
		expect(() =>
			new WebhookAsymmetric("other", [keyBody.publicKey]).verify(
				ret.raw,
				Object.fromEntries(ret.headers),
			),
		).toThrow();

		// the key is kept between restarts
		await createWebhookKey();
		const [, again] = await req("GET", "webhooks/public-key", undefined, []);
		expect(again.publicKey).toBe(keyBody.publicKey);
	});

	it("Send user events with their user", async () => {
		// a running worker gets woken up by the insert
		const release = await processWebhooks(true);
		const [resp, body] = await setMovieStatus(bubble.slug, {
			status: "completed",
			score: 80,
			completedAt: null,
		});
		expectStatus(resp, body).toBe(200);
		for (let i = 0; i < 50 && !received.length; i++) await Bun.sleep(20);
		release();

		const ret = received
			.splice(0)
			.map((x) => ({ ...x, body: JSON.parse(x.body) }));
		expect(ret.map((x) => x.body)).toEqual([
			{
				action: "created",
				kind: "watchstatus",
				show: { id: expect.any(String), slug: bubble.slug, kind: "movie" },
				watchStatus: expect.objectContaining({ status: "completed" }),
				user: "39158be0-3f59-4c45-b00d-d25b3bc2b884",
			},
		]);
	});

	it("Rename", async () => {
		let [resp, body] = await req("POST", "webhooks", { name: "other", url });
		expectStatus(resp, body).toBe(201);
		const other = body.id;

		[resp, body] = await req("PATCH", `webhooks/${hook.id}`, { name: "other" });
		expectStatus(resp, body).toBe(409);
		[resp, body] = await req("DELETE", `webhooks/${other}`);
		expectStatus(resp, body).toBe(200);

		[resp, body] = await req("PATCH", `webhooks/${hook.id}`, {
			name: "renamed",
		});
		expectStatus(resp, body).toBe(200);
		expect(body.name).toBe("renamed");
		[resp, body] = await req("PATCH", "webhooks/renamed", { name: "test" });
		expectStatus(resp, body).toBe(200);
		expect(body.name).toBe("test");
	});

	it("Filter kinds", async () => {
		let [resp, body] = await req("PATCH", `webhooks/${hook.id}`, {
			kinds: ["serie"],
		});
		expectStatus(resp, body).toBe(200);
		expect(body.kinds).toEqual(["serie"]);

		[resp, body] = await setMovieStatus(bubble.slug, {
			status: "dropped",
			score: null,
			completedAt: null,
		});
		expectStatus(resp, body).toBe(200);
		expect(await db.select().from(webhookDeliveries)).toEqual([]);

		[resp, body] = await req("PATCH", `webhooks/${hook.id}`, { kinds: null });
		expectStatus(resp, body).toBe(200);
	});

	it("Retry failed deliveries", async () => {
		respond = 500;
		let [resp, body] = await setMovieStatus(bubble.slug, {
			status: "planned",
			score: null,
			completedAt: null,
		});
		expectStatus(resp, body).toBe(200);
		expect(await deliver()).toHaveLength(1);

		const [pending] = await db.select().from(webhookDeliveries);
		expect(pending.attempt).toBe(1);
		expect(pending.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
		[resp, body] = await req("GET", "webhooks");
		expect(body.items[0]).toMatchObject({
			lastStatus: 500,
			lastError: expect.stringContaining("500"),
		});

		// not retried before its time
		expect(await deliver()).toEqual([]);

		respond = 200;
		await db.update(webhookDeliveries).set({ nextAttemptAt: new Date() });
		const [ret] = await deliver();
		expect(ret.headers.get("webhook-id")).toBe(pending.id);
		expect(await db.select().from(webhookDeliveries)).toEqual([]);
		[resp, body] = await req("GET", "webhooks");
		expect(body.items[0]).toMatchObject({
			lastStatus: 200,
			lastError: null,
			lastDeliveredAt: expect.any(String),
		});
	});

	it("Test webhooks", async () => {
		const [resp, body] = await req("POST", `webhooks/${hook.id}/test`);
		expectStatus(resp, body).toBe(200);
		expect(body).toEqual({ status: 200, error: null });
		expect(received.map((x) => JSON.parse(x.body))).toEqual([
			{ action: "ping" },
		]);
	});

	it("Env webhooks", async () => {
		process.env.WEBHOOK_FROMENV_URL = url;
		process.env.WEBHOOK_FROMENV_KINDS = "movie, serie";
		await syncEnvWebhooks();
		let [resp, body] = await req("GET", "webhooks");
		const env = body.items.find((x: any) => x.name === "fromenv");
		expect(env).toMatchObject({ source: "env", kinds: ["movie", "serie"] });

		[resp, body] = await req("PATCH", `webhooks/${env.id}`, { kinds: null });
		expectStatus(resp, body).toBe(403);
		[resp, body] = await req("DELETE", `webhooks/${env.id}`);
		expectStatus(resp, body).toBe(403);

		process.env.WEBHOOK_FROMENV_KINDS = "movie,movies";
		const err = await syncEnvWebhooks().catch((e: Error) => e);
		expect(err?.message).toContain("movies");

		delete process.env.WEBHOOK_FROMENV_URL;
		delete process.env.WEBHOOK_FROMENV_KINDS;
		await syncEnvWebhooks();
		[resp, body] = await req("GET", "webhooks");
		expect(body.items.map((x: any) => x.name)).toEqual(["test"]);
	});

	it("Delete", async () => {
		let [resp, body] = await req("DELETE", `webhooks/${hook.id}`);
		expectStatus(resp, body).toBe(200);
		[resp, body] = await req("GET", "webhooks");
		expect(body.items).toEqual([]);
	});
});
