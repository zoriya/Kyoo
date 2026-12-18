import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { EntrySelect } from "~/components/entries/select";
import type { Entry } from "~/models";
import { Icon, Link, P, PressableFeedback } from "~/primitives";
import { cn, displayRuntime } from "~/utils";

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

	return (
		<View className="min-w-0 shrink flex-row rounded-full shadow-[0_6px_20px_rgba(107,0,184,.45)] max-md:flex-1">
			<Link
				href={target.videos.length > 1 ? null : target.href}
				onPress={target.videos.length > 1 ? () => setPicking(true) : undefined}
				disabled={!target.videos.length}
				className={cn(
					"min-w-0 shrink overflow-hidden bg-accent outline-0 max-md:flex-1",
					"highlighted:bg-accent-highlight",
					target.videos.length > 1 ? "rounded-l-full" : "rounded-full",
					!target.videos.length && "opacity-60",
				)}
			>
				<View className="flex-row items-center gap-3 pt-3 pr-7 pb-2.5 pl-5 max-md:h-10 max-md:justify-center max-md:gap-2 max-md:px-4 max-md:py-0">
					<Icon
						icon={PlayArrow}
						className="h-6 w-6 fill-white max-md:h-5 max-md:w-5 dark:fill-white"
					/>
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
							{target.percent > 5 && !target.completed && target.runtime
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
				</View>
				<View
					className={cn(
						"h-1",
						target.percent > 5 && !target.completed && "bg-white/25",
					)}
				>
					{target.percent > 5 && !target.completed && (
						<View
							className="h-1 bg-white"
							style={{ width: `${target.percent}%` }}
						/>
					)}
				</View>
			</Link>
			{target.videos.length > 1 && (
				<PressableFeedback
					onPress={() => setPicking(true)}
					aria-label={t("show.multiVideos")}
					className="justify-center rounded-r-full border-l border-white/25 bg-accent-dark pr-4 pl-3 outline-0 highlighted:bg-accent-highlight"
				>
					<Icon
						icon={ExpandMore}
						className="h-5 w-5 fill-white dark:fill-white"
					/>
				</PressableFeedback>
			)}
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
		</View>
	);
};
