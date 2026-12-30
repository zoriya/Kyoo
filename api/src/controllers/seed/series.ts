import { t } from "elysia";
import { db } from "~/db";
import { broadcast } from "~/events";
import type { SeedSerie } from "~/models/serie";
import { getYear } from "~/utils";
import { insertCollection } from "./insert/collection";
import { insertEntries } from "./insert/entries";
import { insertSeasons } from "./insert/seasons";
import { insertShow } from "./insert/shows";
import { insertStaff } from "./insert/staff";
import { insertStudios } from "./insert/studios";
import { guessNextRefresh } from "./refresh";

export const SeedSerieResponse = t.Object({
	id: t.String({ format: "uuid" }),
	slug: t.String({ format: "slug", examples: ["made-in-abyss"] }),
	seasons: t.Array(
		t.Object({
			id: t.String({ format: "uuid" }),
			slug: t.String({ format: "slug", examples: ["made-in-abyss-s1"] }),
		}),
	),
	entries: t.Array(
		t.Object({
			id: t.String({ format: "uuid" }),
			slug: t.String({ format: "slug", examples: ["made-in-abyss-s1e1"] }),
			videos: t.Array(
				t.Object({
					slug: t.String({
						format: "slug",
						examples: ["mode-in-abyss-s1e1v2"],
					}),
				}),
			),
		}),
	),
	extras: t.Array(
		t.Object({
			id: t.String({ format: "uuid" }),
			slug: t.String({ format: "slug", examples: ["made-in-abyss-s1e1"] }),
		}),
	),
	collection: t.Nullable(
		t.Object({
			id: t.String({ format: "uuid" }),
			slug: t.String({
				format: "slug",
				examples: ["made-in-abyss-collection"],
			}),
		}),
	),
	studios: t.Array(
		t.Object({
			id: t.String({ format: "uuid" }),
			slug: t.String({ format: "slug", examples: ["mappa"] }),
		}),
	),
	staff: t.Array(
		t.Object({
			id: t.String({ format: "uuid" }),
			slug: t.String({ format: "slug", examples: ["hiroyuki-sawano"] }),
		}),
	),
});
export type SeedSerieResponse = typeof SeedSerieResponse.static;

export const seedSerie = async (
	seed: Omit<SeedSerie, "slug"> & { slug?: string },
	// update the serie with this id instead of creating a new one
	id?: string,
): Promise<
	| (SeedSerieResponse & {
			updated: boolean;
			collection: { id: string; slug: string; updated: boolean } | null;
	  })
	| {
			status: 409;
			message: string;
			details: { id: string; slug: string; reason: "externalId" | "slug" };
	  }
	| { status: 422; message: string }
> => {
	if (seed.slug === "random") {
		if (!seed.startAir) {
			return {
				status: 422,
				message: "`random` is a reserved slug. Use something else.",
			};
		}
		seed.slug = `random-${getYear(seed.startAir)}`;
	}

	const {
		translations,
		seasons,
		entries,
		extras,
		collection,
		studios,
		staff,
		...serie
	} = seed;
	const nextRefresh = guessNextRefresh({ ...seed, kind: "serie" });
	const ori = translations[serie.originalLanguage];
	const original = ori
		? {
				...ori,
				latinName: ori.latinName ?? null,
				language: serie.originalLanguage,
			}
		: {
				name: null,
				latinName: null,
				language: serie.originalLanguage,
			};

	const col = await insertCollection(collection, {
		startAir: serie.startAir,
		endAir: serie.endAir,
	});

	const show = await insertShow(
		{
			kind: "serie",
			nextRefresh,
			collectionPk: col?.pk,
			entriesCount: entries.length,
			seasonsCount: seasons.filter((x) => x.seasonNumber !== 0).length,
			id,
			...serie,
		},
		original,
		translations,
	);
	if ("status" in show) return show;

	const retSeasons = await insertSeasons(
		show,
		seasons.map((s) => ({
			...s,
			entriesCount: entries.filter((x) =>
				x.kind === "episode"
					? x.seasonNumber === s.seasonNumber
					: s.seasonNumber === 0,
			).length,
		})),
	);
	const retEntries = await insertEntries(show, entries);
	const retExtras = await insertEntries(
		show,
		(extras ?? []).map((x) => ({ ...x, kind: "extra", extraKind: x.kind })),
		true,
	);

	const retStudios = await insertStudios(studios, show.pk);
	const retStaff = await insertStaff(staff, show.pk);

	await broadcast(db, [
		{
			action: show.updated ? "updated" : "created",
			kind: "serie",
			id: show.id,
			slug: show.slug,
		},
		...(col
			? [
					{
						action: col.updated ? ("updated" as const) : ("created" as const),
						kind: "collection" as const,
						id: col.id,
						slug: col.slug,
					},
				]
			: []),
	]);

	return {
		updated: show.updated,
		id: show.id,
		slug: show.slug,
		seasons: retSeasons,
		entries: retEntries,
		extras: retExtras,
		collection: col,
		studios: retStudios,
		staff: retStaff,
	};
};
