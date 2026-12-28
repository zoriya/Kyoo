import { buildUrl } from "tests/utils";
import { handlers } from "~/base";
import type { RequestStatus } from "~/models/request";
import { getJwtHeaders } from "./jwt";

type User = Parameters<typeof getJwtHeaders>[0];

export const createRequest = async (
	kind: "movies" | "series",
	id: string,
	req: {
		seasons?: number[] | null;
		user?: string;
		externalId?: Record<string, string>;
	},
	user?: User,
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`${kind}/${id}/requests`), {
			method: "POST",
			body: JSON.stringify(req),
			headers: {
				"Content-Type": "application/json",
				...(await getJwtHeaders(user)),
			},
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const deleteRequest = async (
	kind: "movies" | "series",
	id: string,
	query: { user?: string; seasons?: number[] },
	user?: User,
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`${kind}/${id}/requests`, query), {
			method: "DELETE",
			headers: await getJwtHeaders(user),
		}),
	);
	const body = resp.status === 204 ? {} : await resp.json();
	return [resp, body] as const;
};

export const editRequest = async (
	kind: "movies" | "series",
	id: string,
	req: {
		seasons?: number[] | null;
		status?: RequestStatus;
		reason?: string | null;
		externalId?: Record<string, string>;
	},
	user?: User,
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`${kind}/${id}/requests`), {
			method: "PATCH",
			body: JSON.stringify(req),
			headers: {
				"Content-Type": "application/json",
				...(await getJwtHeaders(user)),
			},
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};
