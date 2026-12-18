import ClosedCaption from "@material-symbols/svg-400/rounded/closed_caption-fill.svg";
import MenuIcon from "@material-symbols/svg-400/rounded/menu-fill.svg";
import SkipNext from "@material-symbols/svg-400/rounded/skip_next-fill.svg";
import SkipPrevious from "@material-symbols/svg-400/rounded/skip_previous-fill.svg";
import { type ComponentProps, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { type PressableProps, View, type ViewProps } from "react-native";
import { usePlayer, usePlayerState } from "react-native-omni";
import type { Chapter, Entry, Serie } from "~/models";
import { Button, FocusGroup, IconButton, P } from "~/primitives";
import { cn } from "~/utils";
import { EntriesMenu } from "../entries-menu";
import { Filmstrip } from "../scrubber";
import { PlayButton } from "./misc";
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
	hiddenSeek?: { direction: number; held: boolean } | null;
} & ViewProps) => {
	const { t } = useTranslation();
	const player = usePlayer();
	const [seek, setSeek] = useState<number | null>(null);
	const menuProps = {
		onMenuOpen: () => setMenu(true),
		onMenuClose: () => setMenu(false),
	};
	const closeEntries = () => setEntriesOpen(false);

	return (
		<View
			className={cn("px-safe-offset-16 pb-safe-offset-8", className)}
			{...props}
		>
			{seek !== null ? (
				<View className="-mx-16">
					<Filmstrip seek={seek} chapters={chapters} />
				</View>
			) : (
				<PlayerTitle {...meta} className="mb-5" />
			)}
			<View className="flex-row items-center gap-5">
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
			<FocusGroup
				trapFocusLeft
				trapFocusRight
				className={cn(
					"mt-5 flex-row items-center transition-opacity",
					seek !== null && "opacity-35",
				)}
			>
				<View className="flex-1 flex-row">
					{serie && (
						<Pill
							icon={MenuIcon}
							text={t("player.episodes")}
							onPress={() => setEntriesOpen(true)}
							onFocus={closeEntries}
						/>
					)}
				</View>
				<View className="flex-row items-center gap-4">
					<IconButton
						icon={SkipPrevious}
						onPress={() => player.playPrev()}
						disabled={!hasPrev}
						focusable={hasPrev}
						onFocus={closeEntries}
						className={cn(
							"h-12 w-12 items-center justify-center p-0 outline-0 highlighted:bg-accent",
							!hasPrev && "opacity-35",
						)}
						iconClassName="h-7 w-7 fill-slate-50 dark:fill-slate-50"
					/>
					<PlayButton
						// the seekbar or the episodes take the focus when they come up
						hasTVPreferredFocus={hiddenSeek == null && !entriesOpen}
						onFocus={closeEntries}
						className="h-16 w-16 items-center justify-center bg-slate-50/15 p-0 outline-0 highlighted:bg-accent"
						iconClassName="h-9 w-9 fill-slate-50 dark:fill-slate-50"
					/>
					<IconButton
						icon={SkipNext}
						onPress={() => player.playNext()}
						disabled={!hasNext}
						focusable={hasNext}
						onFocus={closeEntries}
						className={cn(
							"h-12 w-12 items-center justify-center p-0 outline-0 highlighted:bg-accent",
							!hasNext && "opacity-35",
						)}
						iconClassName="h-7 w-7 fill-slate-50 dark:fill-slate-50"
					/>
				</View>
				<View className="flex-1 flex-row items-center justify-end gap-3">
					<Suspense fallback={null}>
						<TracksMenu
							{...menuProps}
							Trigger={TracksPill}
							onFocus={closeEntries}
						/>
					</Suspense>
					<VideoMenu
						{...menuProps}
						onFocus={closeEntries}
						className="h-11 w-11 items-center justify-center bg-slate-50/15 p-0 outline-0 highlighted:bg-accent"
						iconClassName="h-6 w-6 fill-slate-50 dark:fill-slate-50"
					/>
					<QualityMenu
						{...menuProps}
						onFocus={closeEntries}
						className="h-11 w-11 items-center justify-center bg-slate-50/15 p-0 outline-0 highlighted:bg-accent"
						iconClassName="h-6 w-6 fill-slate-50 dark:fill-slate-50"
					/>
				</View>
			</FocusGroup>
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

const Pill = <AsProps = PressableProps>(
	props: ComponentProps<typeof Button<AsProps>>,
) => {
	return (
		<Button
			className="border-0 bg-slate-50/15 py-2.5 pr-5 pl-3.5"
			textClassName="text-slate-50 dark:text-slate-50"
			iconClassName="fill-slate-50 dark:fill-slate-50"
			{...props}
		/>
	);
};

const TracksPill = ({ children: _, ...props }: PressableProps) => {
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
		<Pill
			icon={ClosedCaption}
			text={t("player.tracks")}
			right={
				<P className="ml-2 text-sm text-slate-300 dark:text-slate-300">
					{[audio, subtitle ?? t("player.subtitle-off")]
						.filter((x) => x)
						.join(" · ")}
				</P>
			}
			{...props}
		/>
	);
};
