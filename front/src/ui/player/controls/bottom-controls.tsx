import ClosedCaption from "@material-symbols/svg-400/rounded/closed_caption-fill.svg";
import MenuIcon from "@material-symbols/svg-400/rounded/menu-fill.svg";
import SkipNext from "@material-symbols/svg-400/rounded/skip_next-fill.svg";
import SkipPrevious from "@material-symbols/svg-400/rounded/skip_previous-fill.svg";
import { type ComponentProps, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	type PressableProps,
	View,
	type ViewProps,
} from "react-native";
import { usePlayer, usePlayerState } from "react-native-omni";
import type { Chapter, Entry, Serie } from "~/models";
import {
	Button,
	Icon,
	IconButton,
	type Menu,
	P,
	PressableFeedback,
	tooltip,
} from "~/primitives";
import { cn } from "~/utils";
import { EntriesMenu } from "../entries-menu";
import { BottomScrubber } from "../scrubber";
import { CastButton, FullscreenButton, PlayButton, VolumeSlider } from "./misc";
import { PlayerTitle } from "./player-title";
import { ProgressBar, ProgressText } from "./progress";
import { QualityMenu, TracksMenu, VideoMenu } from "./tracks-menu";

export const BottomControls = ({
	meta,
	chapters,
	hasPrev,
	hasNext,
	setMenu,
	setSeeking,
	hiddenSeek,
	serie,
	entry,
	onPlay,
	entriesOpen,
	setEntriesOpen,
	className,
	...props
}: {
	meta: ComponentProps<typeof PlayerTitle>;
	serie?: Serie;
	entry?: Entry;
	onPlay: (videoSlug: string) => void;
	entriesOpen: boolean;
	setEntriesOpen: (open: boolean) => void;
	chapters: Chapter[];
	hasPrev: boolean;
	hasNext: boolean;
	setMenu: (isOpen: boolean) => void;
	setSeeking: (isSeeking: boolean) => void;
	// the arrow that brought up the controls, the seekbar takes the focus and handles it
	hiddenSeek?: { direction: number; held: boolean } | null;
} & ViewProps) => {
	const { t } = useTranslation();
	const player = usePlayer();
	const [seek, setSeek] = useState<number | null>(null);
	// phones swap the buttons for a strip of frames while seeking
	const bottomSeek = Platform.OS !== "web" && seek !== null;
	const openEntries = serie && (() => setEntriesOpen(true));
	const menuProps = {
		onMenuOpen: () => setMenu(true),
		onMenuClose: () => setMenu(false),
	};
	const menu = {
		...menuProps,
		className:
			"h-10 w-10 items-center justify-center p-0 highlighted:bg-slate-50/15 touch:h-9 touch:w-9 touch:bg-slate-50/15",
		iconClassName: "fill-slate-50 dark:fill-slate-50",
	} satisfies Partial<
		ComponentProps<
			typeof Menu<ComponentProps<typeof IconButton<PressableProps>>>
		>
	>;

	return (
		<View
			className={cn("px-safe-offset-8 pb-safe-offset-2", className)}
			{...props}
		>
			{!bottomSeek && (
				<PlayerTitle {...meta} className="mb-3 touch:hidden" />
			)}
			<View className="flex-row items-center gap-4">
				<ProgressText seek={seek} className="min-w-12" />
				<View className="flex-1">
					<ProgressBar
						chapters={chapters}
						seek={seek}
						setSeek={setSeek}
						setSeeking={setSeeking}
						hasTVPreferredFocus={hiddenSeek != null}
						seekOnFocus={hiddenSeek ?? undefined}
					/>
				</View>
				<ProgressText
					seek={seek}
					remaining
					className="min-w-12 text-right text-slate-300 dark:text-slate-300"
				/>
			</View>
			{bottomSeek ? (
				<BottomScrubber seek={seek} chapters={chapters} />
			) : (
				<View className="mt-1 h-13 flex-row items-center justify-between touch:mt-2">
					<View className="flex-row items-center gap-1">
						<View className="flex-row items-center gap-1 touch:hidden">
							<PlayButton
								className="h-11 w-11 items-center justify-center bg-slate-50/15 p-0 highlighted:bg-slate-50/15"
								iconClassName="h-7 w-7 fill-slate-50 dark:fill-slate-50"
							/>
							<IconButton
								icon={SkipPrevious}
								onPress={() => player.playPrev()}
								disabled={!hasPrev}
								className={cn(
									"h-10 w-10 items-center justify-center p-0 highlighted:bg-slate-50/15",
									!hasPrev && "opacity-35 highlighted:bg-transparent",
								)}
								iconClassName="fill-slate-50 dark:fill-slate-50"
								{...(hasPrev && tooltip(t("player.previous"), true))}
							/>
							<IconButton
								icon={SkipNext}
								onPress={() => player.playNext()}
								disabled={!hasNext}
								className={cn(
									"h-10 w-10 items-center justify-center p-0 highlighted:bg-slate-50/15",
									!hasNext && "opacity-35 highlighted:bg-transparent",
								)}
								iconClassName="fill-slate-50 dark:fill-slate-50"
								{...(hasNext && tooltip(t("player.next"), true))}
							/>
							{Platform.OS === "web" && (
								<VolumeSlider iconClassName="fill-slate-50 dark:fill-slate-50" />
							)}
						</View>
						{openEntries && (
							<Button
								icon={MenuIcon}
								text={t("player.episodes")}
								onPress={openEntries}
								className="hidden h-9 border-0 bg-slate-50/15 py-0 pr-4 pl-3 touch:flex"
								textClassName="text-sm text-slate-50 dark:text-slate-50"
								iconClassName="fill-slate-50 dark:fill-slate-50"
							/>
						)}
					</View>
					<View className="flex-row items-center gap-1 touch:gap-2">
						{openEntries && (
							<IconButton
								icon={MenuIcon}
								onPress={openEntries}
								className="h-10 w-10 items-center justify-center p-0 highlighted:bg-slate-50/15 touch:hidden"
								iconClassName="fill-slate-50 dark:fill-slate-50"
								{...tooltip(t("player.episodes"), true)}
							/>
						)}
						<Suspense fallback={null}>
							<TracksMenu {...menuProps} Trigger={TracksTrigger} />
						</Suspense>
						<VideoMenu {...menu} />
						<QualityMenu {...menu} />
						<CastButton
							className="h-10 w-10 items-center justify-center p-0 highlighted:bg-slate-50/15 touch:h-9 touch:w-9 touch:bg-slate-50/15"
							iconClassName="fill-slate-50 dark:fill-slate-50"
						/>
						{Platform.OS === "web" && (
							<FullscreenButton
								className="h-10 w-10 items-center justify-center p-0 highlighted:bg-slate-50/15 touch:hidden"
								iconClassName="fill-slate-50 dark:fill-slate-50"
							/>
						)}
					</View>
				</View>
			)}
			{serie && (
				<EntriesMenu
					isOpen={entriesOpen}
					onOpen={() => setEntriesOpen(true)}
					onClose={() => setEntriesOpen(false)}
					serie={serie}
					current={entry}
					onPlay={(video) => {
						setEntriesOpen(false);
						onPlay(video);
					}}
				/>
			)}
		</View>
	);
};

const TracksTrigger = ({
	className,
	children: _,
	...props
}: PressableProps) => {
	const { t } = useTranslation();
	const audios = usePlayerState("audios");
	const subtitles = usePlayerState("subtitles");
	const audioLang = audios.find((x) => x.selected)?.language;
	const audio =
		audioLang && audioLang !== "und"
			? audioLang.split("-")[0].toUpperCase()
			: null;
	const sub = subtitles.find((x) => x.selected);
	const subtitle = sub
		? sub.language && sub.language !== "und"
			? sub.language.split("-")[0].toUpperCase()
			: sub.label
		: null;

	return (
		<PressableFeedback
			className={cn(
				"group flex-row items-center justify-center rounded-full outline-0",
				"no-touch:h-10 no-touch:w-10 no-touch:highlighted:bg-slate-50/15",
				"touch:h-9 touch:gap-2 touch:bg-slate-50/15 touch:pr-3.5 touch:pl-2.5",
				"focus-visible:outline-3 focus-visible:outline-highlight",
				className as string,
			)}
			{...props}
		>
			<Icon icon={ClosedCaption} className="fill-slate-50 dark:fill-slate-50" />
			{subtitle && (
				<P className="absolute top-0.5 right-0 rounded bg-slate-50 px-1 font-headers text-[9px] font-semibold text-slate-950 touch:hidden dark:text-slate-950">
					{subtitle}
				</P>
			)}
			<P className="hidden font-headers text-xs font-semibold text-slate-50 touch:flex dark:text-slate-50">
				{[audio, subtitle ?? t("player.subtitle-off")]
					.filter((x) => x)
					.join(" · ")}
			</P>
		</PressableFeedback>
	);
};
