import Search from "@material-symbols/svg-400/rounded/search-fill.svg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Show } from "~/models";
import { Modal } from "~/primitives";
import { CheckEpisodesStep, type EpisodeGuess } from "./steps/check-episodes";
import { type PickedShow, PickShowStep } from "./steps/pick-show";

export const LinkVideosModal = ({
	title,
	initialKind,
	videos,
	isLoading,
	current,
	onLinked,
}: {
	title: string;
	initialKind?: "movie" | "serie";
	videos: { id: string; path?: string; episodes: EpisodeGuess[] }[];
	isLoading?: boolean;
	// the show being edited, opens on the episodes step with it picked
	current?: Show;
	onLinked?: (show: Show) => Promise<void>;
}) => {
	const { t } = useTranslation();
	const [show, setShow] = useState<PickedShow | null>(current ?? null);

	return (
		<Modal icon={Search} title={title} scroll={false}>
			{!show ? (
				<PickShowStep initialKind={initialKind} onSelect={setShow} />
			) : (
				<CheckEpisodesStep
					show={show}
					setShow={setShow}
					videos={videos}
					isLoading={isLoading}
					current={current}
					onLinked={onLinked}
				/>
			)}
		</Modal>
	);
};
