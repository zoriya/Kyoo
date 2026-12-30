import { db } from "~/db";
import { broadcast } from "~/events";
import type { SeedCollection } from "~/models/collections";
import { insertShow } from "./insert/shows";
import { guessNextRefresh } from "./refresh";

export const seedCollection = async (
	seed: Omit<SeedCollection, "slug"> & { slug?: string },
	existing: { id: string; endAir: string | null },
) => {
	const { translations, ...col } = seed;
	const ori = translations[col.originalLanguage];
	const ret = await insertShow(
		{
			kind: "collection",
			status: "unknown",
			entriesCount: 0,
			nextRefresh: guessNextRefresh({
				...seed,
				kind: "collection",
				endAir: existing.endAir,
			}),
			...col,
			id: existing.id,
		},
		ori
			? {
					...ori,
					latinName: ori.latinName ?? null,
					language: col.originalLanguage,
				}
			: { name: null, latinName: null, language: col.originalLanguage },
		translations,
	);
	if ("status" in ret) return ret;

	await broadcast(db, {
		action: "updated",
		kind: "collection",
		id: ret.id,
		slug: ret.slug,
	});
	return { id: ret.id, slug: ret.slug };
};
