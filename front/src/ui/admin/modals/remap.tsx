import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
	type QueryIdentifier,
	useDLE,
	useInfiniteDLE,
	useMutation,
} from "~/data";
import { Video } from "~/models";
import { useQueryState } from "~/utils";
import { Header } from "../../details/hero";
import { LinkVideosModal } from "./link-videos";
import { toGuess } from "./steps/check-episodes";

// /{movies|series}/:slug/remap: move every video of a show to another one, then delete it.
// with `edit` (/{movies|series}/:slug/videos), change the links of the videos without changing the show.
export const RemapModal = ({
	kind,
	edit,
}: {
	kind: "movie" | "serie";
	edit?: boolean;
}) => {
	const [slug] = useQueryState("slug", undefined!);
	const { t } = useTranslation();
	const router = useRouter();
	const { data: show, loading } = useDLE(Header.query(kind, slug));
	const series = useInfiniteDLE({
		...RemapModal.videosQuery(slug),
		enabled: kind === "serie",
	});
	// every video is loaded so they're all moved
	useEffect(() => {
		if (series.hasNextPage && !series.isFetching) series.fetchNextPage();
	}, [series.hasNextPage, series.isFetching, series.fetchNextPage]);
	const deleteOld = useMutation(() => ({
		method: "DELETE",
		path: ["api", `${kind}s`, slug],
	}));

	return (
		<LinkVideosModal
			// `current` is only read on mount
			key={show?.id}
			title={t("show.remap")}
			initialKind={kind}
			videos={
				kind === "serie"
					? series.items.map((x) => ({
							id: x.id,
							path: x.path,
							episodes: edit
								? (x.entries ?? []).map(toGuess)
								: x.entries?.length
									? x.entries.map(toGuess)
									: x.guess.episodes,
						}))
					: show?.kind === "movie"
						? (show.videos ?? []).map((x) => ({
								id: x.id,
								path: x.path,
								episodes: [],
							}))
						: []
			}
			isLoading={
				kind === "serie" ? series.isFetching || series.hasNextPage : loading
			}
			current={edit ? show : undefined}
			onLinked={async (picked) => {
				if (picked.slug === slug) {
					if (router.canGoBack()) router.back();
					return;
				}
				await deleteOld.mutate();
				router.replace(`/${picked.kind}s/${picked.slug}`);
			}}
		/>
	);
};

RemapModal.videosQuery = (slug: string): QueryIdentifier<Video> => ({
	schema: Video,
	path: ["api", "series", slug, "videos"],
	params: { sort: "path", limit: 250 },
	infinite: true,
});
