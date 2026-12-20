import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDLE, useMutation, useWebsockets } from "~/data";
import { Event, type SearchMovie, type SearchSerie, Show } from "~/models";
import { UnmatchedPage } from "../../../unmatched";
import type { PickedShow } from "./pick-show";

// a show from the providers is queued in the scanner, the api broadcasts it once it's in the library
export const useImportShow = (
	show: PickedShow,
	onImported: (show: Show) => void,
) => {
	const { t } = useTranslation();
	const importing =
		show.kind === "search-movie" || show.kind === "search-serie" ? show : null;
	const kind = show.kind === "search-movie" ? "movie" : "serie";
	const [request, setRequest] = useState<string>();
	const [failed, setFailed] = useState<string | null>(null);
	const addShow = useMutation((show: SearchMovie | SearchSerie) => ({
		method: "POST",
		path: ["scanner", `${kind}s`],
		body: {
			title: show.name,
			year:
				"airDate" in show
					? show.airDate?.getFullYear()
					: show.startAir?.getFullYear(),
			externalId: Object.fromEntries(
				Object.entries(show.externalId).map(([k, v]) => [k, v[0].dataId]),
			),
			// linked by the episodes step
			videos: [],
		},
	}));
	const getShow = useMutation((slug: string) => ({
		method: "GET",
		path: ["api", `${kind}s`, slug],
		schema: Show,
	}));

	useWebsockets({
		filterActions: [],
		parser: Event,
		enabled: !!importing,
		onMessage: async (event) => {
			if (!importing || event.kind !== kind || event.action === "deleted")
				return;
			const ret = (await getShow.mutate(event.slug)) as Show;
			const same = Object.entries(importing.externalId).some(([k, v]) =>
				ret.externalId[k]?.some((x) => x.dataId === v[0].dataId),
			);
			if (same) onImported(ret);
		},
	});
	const queue = useEffectEvent((show: SearchMovie | SearchSerie) => {
		setFailed(null);
		addShow
			.mutate(show)
			.then((ret) => setRequest((ret as { id: string }).id))
			.catch((e) => setFailed(e?.message ?? t("errors.unknown")));
	});
	useEffect(() => {
		if (importing) queue(importing);
	}, [importing]);

	const { data: scans } = useDLE({
		...UnmatchedPage.scanQuery(),
		enabled: !!importing,
	});
	const scan = scans?.items?.find(
		(x) => x.id === request && x.status === "failed",
	);

	return {
		importing: !!importing,
		error:
			failed ??
			(scan ? (scan.error?.message ?? t("errors.unknown")) : undefined),
	};
};
