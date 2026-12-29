import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { EntrySelect } from "~/components/entries/select";
import type { Entry } from "~/models";
import { Button, Link, P } from "~/primitives";
import { displayRuntime } from "~/utils";

export const PlayButton = ({
	subtitle,
	...target
}: {
	name: string | null;
	displayNumber: string | null;
	percent: number;
	runtime: number | null;
	href: string | null;
	videos: NonNullable<Entry["videos"]>;
	lastPlayed: string | null;
	completed: boolean;
	subtitle?: string;
}) => {
	const { t } = useTranslation();
	const [picking, setPicking] = useState(false);
	const multi = target.videos.length > 1;
	const inProgress = target.percent > 5 && !target.completed;

	return (
		<>
			<Button
				as={Link}
				href={multi ? null : target.href}
				onPress={multi ? () => setPicking(true) : undefined}
				disabled={!target.videos.length}
				icon={PlayArrow}
				split={
					multi && {
						icon: ExpandMore,
						label: t("show.multiVideos"),
						onPress: () => setPicking(true),
					}
				}
				className="h-15.5 min-w-0 shrink shadow-[0_6px_20px_rgba(107,0,184,.45)] max-md:h-11 max-md:flex-1"
				iconClassName="mr-3 h-6 w-6 max-md:mr-2 max-md:h-5 max-md:w-5"
			>
				<View className="min-w-0 shrink max-md:flex-row max-md:items-baseline max-md:gap-1.5">
					<P
						numberOfLines={1}
						className="shrink-0 text-base leading-5 font-semibold text-white max-md:text-[15px] dark:text-white"
					>
						{target.displayNumber
							? t(
									target.completed
										? "show.rewatchEntry"
										: target.percent > 5
											? "show.continue"
											: "show.playEntry",
									{ entry: target.displayNumber },
								)
							: t(
									target.completed
										? "show.rewatch"
										: target.percent > 5
											? "downloads.resume"
											: "show.play",
								)}
					</P>
					<P
						numberOfLines={1}
						className="shrink text-xs leading-4 text-purple-200 max-md:text-[13px] dark:text-purple-200"
					>
						<P className="text-purple-200 md:hidden dark:text-purple-200">
							{"· "}
						</P>
						{inProgress && target.runtime
							? t("show.minLeft", {
									count: Math.round(
										(target.runtime * (100 - target.percent)) / 100,
									),
								})
							: [subtitle, displayRuntime(target.runtime)]
									.filter((x) => x)
									.join(" · ")}
					</P>
				</View>
				{inProgress && (
					<View className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
						<View
							className="h-1 bg-white"
							style={{ width: `${target.percent}%` }}
						/>
					</View>
				)}
			</Button>
			<EntrySelect
				entry={
					picking
						? {
								displayNumber: target.displayNumber,
								name: target.name,
								videos: target.videos,
								lastPlayed: target.lastPlayed,
							}
						: null
				}
				onClose={() => setPicking(false)}
			/>
		</>
	);
};
