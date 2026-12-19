import Search from "@material-symbols/svg-400/rounded/search-fill.svg";
import { useTranslation } from "react-i18next";
import { Fetch, type QueryIdentifier, useInfiniteDLE } from "~/data";
import { Video } from "~/models";
import { useQueryState } from "~/utils";
import { UnmatchedPage } from "../unmatched";
import { AddPage } from "./add";

const MatchAll = ({ title }: { title: string }) => {
	const { t } = useTranslation();
	const { items, isFetching } = useInfiniteDLE(UnmatchedPage.query(title));
	const videos = items.filter((x) => x.guess.title === title);

	return (
		<AddPage
			icon={Search}
			title={
				isFetching
					? t("misc.loading")
					: t("admin.unmatched.match-file", { file: title })
			}
			videos={videos.map((x) => ({ id: x.id, episodes: x.guess.episodes }))}
			disabled={isFetching}
			allowLibrary
		/>
	);
};

export const MatchPage = () => {
	const [id] = useQueryState("id", undefined!);
	const [all] = useQueryState<string | undefined>("all", undefined);
	const { t } = useTranslation();

	if (all) return <MatchAll title={all} />;
	return (
		<Fetch
			query={MatchPage.query(id)}
			Render={(video) => (
				<AddPage
					icon={Search}
					title={t("admin.unmatched.match-file", { file: video.path })}
					videos={[{ id, episodes: video.guess.episodes }]}
					allowLibrary
				/>
			)}
			Loader={() => (
				<AddPage
					icon={Search}
					title={t("misc.loading")}
					videos={[{ id, episodes: [] }]}
					disabled
					allowLibrary
				/>
			)}
		/>
	);
};

MatchPage.query = (id: string): QueryIdentifier<Video> => ({
	schema: Video,
	path: ["api", "videos", id],
});
