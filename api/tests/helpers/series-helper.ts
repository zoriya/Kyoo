import { buildUrl } from "tests/utils";
import { handlers } from "~/base";
import type { SeedHistory } from "~/models/history";
import type { SeedSerie } from "~/models/serie";
import type { SerieWatchStatus } from "~/models/watchlist";
import { getJwtHeaders } from "./jwt";

export const createSerie = async (serie: SeedSerie) => {
	const resp = await handlers.handle(
		new Request(buildUrl("series"), {
			method: "POST",
			body: JSON.stringify(serie),
			headers: {
				"Content-Type": "application/json",
				...(await getJwtHeaders()),
			},
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const getSerie = async (
	id: string,
	{
		langs,
		user,
		...query
	}: {
		langs?: string;
		with?: string[];
		user?: Parameters<typeof getJwtHeaders>[0];
	},
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`series/${id}`, query), {
			method: "GET",
			headers: langs
				? {
						"Accept-Language": langs,
						...(await getJwtHeaders(user)),
					}
				: await getJwtHeaders(user),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const getSeries = async ({
	langs,
	...query
}: {
	langs?: string;
	with?: string[];
}) => {
	const resp = await handlers.handle(
		new Request(buildUrl("series", query), {
			method: "GET",
			headers: langs
				? {
						"Accept-Language": langs,
						...(await getJwtHeaders()),
					}
				: await getJwtHeaders(),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const getSeasons = async (
	serie: string,
	{
		langs,
		...opts
	}: {
		filter?: string;
		limit?: number;
		after?: string;
		sort?: string | string[];
		query?: string;
		langs?: string;
	},
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`series/${serie}/seasons`, opts), {
			method: "GET",
			headers: langs
				? {
						"Accept-Language": langs,
						...(await getJwtHeaders()),
					}
				: await getJwtHeaders(),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const getEntries = async (
	serie: string,
	{
		langs,
		...opts
	}: {
		filter?: string;
		limit?: number;
		after?: string;
		sort?: string | string[];
		query?: string;
		langs?: string;
		includeSeasons?: boolean;
	},
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`series/${serie}/entries`, opts), {
			method: "GET",
			headers: langs
				? {
						"Accept-Language": langs,
						...(await getJwtHeaders()),
					}
				: await getJwtHeaders(),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const getExtras = async (
	serie: string,
	opts: {
		filter?: string;
		limit?: number;
		after?: string;
		sort?: string | string[];
		query?: string;
	},
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`series/${serie}/extras`, opts), {
			method: "GET",
			headers: await getJwtHeaders(),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const getUnknowns = async (opts: {
	filter?: string;
	limit?: number;
	after?: string;
	sort?: string | string[];
	query?: string;
}) => {
	const resp = await handlers.handle(
		new Request(buildUrl("unknowns", opts), {
			method: "GET",
			headers: await getJwtHeaders(),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const getNews = async ({
	langs,
	...opts
}: {
	filter?: string;
	limit?: number;
	after?: string;
	query?: string;
	langs?: string;
}) => {
	const resp = await handlers.handle(
		new Request(buildUrl("news", opts), {
			method: "GET",
			headers: langs
				? {
						"Accept-Language": langs,
						...(await getJwtHeaders()),
					}
				: await getJwtHeaders(),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const setSerieStatus = async (
	id: string,
	status: Omit<SerieWatchStatus, "seenCount">,
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`series/${id}/watchstatus`), {
			method: "POST",
			body: JSON.stringify(status),
			headers: {
				"Content-Type": "application/json",
				...(await getJwtHeaders()),
			},
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const getHistory = async (
	profile: string,
	{
		langs,
		...opts
	}: {
		filter?: string;
		limit?: number;
		after?: string;
		query?: string;
		langs?: string;
	},
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`profiles/${profile}/history`, opts), {
			method: "GET",
			headers: langs
				? {
						"Accept-Language": langs,
						...(await getJwtHeaders()),
					}
				: await getJwtHeaders(),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const addSeasonToHistory = async (serie: string, season: number) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`series/${serie}/seasons/${season}/history`), {
			method: "POST",
			headers: await getJwtHeaders(),
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const addToHistory = async (profile: string, seed: SeedHistory[]) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`profiles/${profile}/history`), {
			method: "POST",
			body: JSON.stringify(seed),
			headers: {
				"Content-Type": "application/json",
				...(await getJwtHeaders()),
			},
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};

export const editSerie = async (
	id: string,
	serie: Omit<SeedSerie, "slug"> & { slug?: string },
) => {
	const resp = await handlers.handle(
		new Request(buildUrl(`series/${id}`), {
			method: "PUT",
			body: JSON.stringify(serie),
			headers: {
				"Content-Type": "application/json",
				...(await getJwtHeaders()),
			},
		}),
	);
	const body = await resp.json();
	return [resp, body] as const;
};
