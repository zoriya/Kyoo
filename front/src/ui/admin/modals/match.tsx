import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { type QueryIdentifier, useDLE, useInfiniteDLE } from "~/data";
import { Video } from "~/models";
import { useQueryState } from "~/utils";
import { LinkVideosModal } from "./link-videos";

export const MatchModal = () => {
	const [id] = useQueryState("id", undefined!);
	const { t } = useTranslation();
	const { data, loading } = useDLE(MatchModal.query(id));

	return (
		<LinkVideosModal
			title={t("admin.unmatched.match-file", { file: data?.path ?? "" })}
			videos={
				data
					? [{ id: data.id, path: data.path, episodes: data.guess.episodes }]
					: []
			}
			isLoading={loading}
		/>
	);
};

MatchModal.query = (id: string): QueryIdentifier<Video> => ({
	schema: Video,
	path: ["api", "videos", id],
});

export const MatchAllModal = () => {
	const [title] = useQueryState("title", undefined!);
	const { t } = useTranslation();
	const { items, isFetching, hasNextPage, fetchNextPage } = useInfiniteDLE(
		MatchAllModal.query(title),
	);
	useEffect(() => {
		if (hasNextPage && !isFetching) fetchNextPage();
	}, [hasNextPage, isFetching, fetchNextPage]);

	return (
		<LinkVideosModal
			title={t("admin.unmatched.match-file", { file: title })}
			videos={items.map((x) => ({
				id: x.id,
				path: x.path,
				episodes: x.guess.episodes,
			}))}
			isLoading={isFetching || hasNextPage}
		/>
	);
};

MatchAllModal.query = (title: string): QueryIdentifier<Video> => ({
	schema: Video,
	path: ["api", "videos", "unmatched"],
	params: {
		filter: `title eq "${title.replaceAll(/["\\]/g, "\\$&")}"`,
		sort: "path",
		limit: 250,
	},
	infinite: true,
});
