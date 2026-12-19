import SkipNext from "@material-symbols/svg-400/rounded/skip_next-fill.svg";
import { type RefObject, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { usePlayer, usePlayerState } from "react-native-omni";
import { useFetch } from "~/data";
import type { Chapter, KImage } from "~/models";
import { Icon, Image, P, PressableFeedback } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { Info } from "~/ui/info";
import { cn, useQueryState } from "~/utils";
import { seekPlayerTo } from "../imperative";
import { toTimerString } from "./progress";

export const SkipChapterButton = ({
	seekEnd,
	chapters,
	isVisible,
	skipRef,
	next,
	className,
}: {
	seekEnd: () => void;
	chapters: Chapter[];
	isVisible: boolean;
	// filled with the skip action while the button is displayed
	skipRef?: RefObject<(() => void) | null>;
	next?: { entryNumber?: string; thumbnail: KImage | null } | null;
	className?: string;
}) => {
	const { t } = useTranslation();
	const account = useAccount();
	const [slug] = useQueryState<string>("slug", undefined!);
	const data = useFetch(Info.infoQuery(slug));
	const lastAutoSkippedChapter = useRef<number | null>(null);

	const player = usePlayer();
	const progress = usePlayerState("currentTime");

	const chapter = chapters.find(
		(chapter) => chapter.startTime <= progress && progress < chapter.endTime,
	);

	const behavior =
		(chapter &&
			chapter.type !== "content" &&
			account?.claims.settings.chapterSkip[chapter.type]) ||
		"showSkipButton";
	const shouldAutoSkip =
		behavior === "autoSkip" ||
		(behavior === "autoSkipExceptFirstAppearance" && !chapter!.firstAppearance);

	// delay credits appearance by a few seconds, we want to make sure it doesn't
	// show on top of the end of the serie. it's common for the end credits music
	// to start playing on top of the episode also.
	const start = chapter
		? chapter.startTime + +(chapter.type === "credits") * 4
		: Infinity;

	useEffect(() => {
		if (
			chapter &&
			shouldAutoSkip &&
			progress >= start &&
			lastAutoSkippedChapter.current !== chapter.startTime
		) {
			lastAutoSkippedChapter.current = chapter.startTime;
			if (data.durationSeconds <= chapter.endTime + 3) return seekEnd();
			seekPlayerTo(player, chapter.endTime);
		}
	}, [chapter, progress, shouldAutoSkip, start, data, player, seekEnd]);

	const upNext = chapter?.type === "credits" && next;
	const shown =
		chapter &&
		chapter.type !== "content" &&
		behavior !== "disabled" &&
		(isVisible || upNext || progress < start + 8);

	const skip = () => {
		if (!chapter) return;
		if (upNext || data.durationSeconds <= chapter.endTime + 3) return seekEnd();
		seekPlayerTo(player, chapter.endTime);
	};

	useEffect(() => {
		if (!skipRef) return;
		skipRef.current = shown ? skip : null;
		return () => {
			skipRef.current = null;
		};
	});

	if (!shown) return null;

	// what's left before it happens on its own: the end of the video for the
	// next entry, the end of the chapter (or the button's display) for a skip
	const left = upNext
		? Math.max(0, data.durationSeconds - progress)
		: Math.max(0, chapter.endTime - progress);
	const total = upNext
		? data.durationSeconds - start
		: chapter.endTime - chapter.startTime;

	return (
		<PressableFeedback
			onPress={skip}
			className={cn(
				"group z-20 flex-row items-center gap-3 overflow-hidden rounded-xl border border-slate-50/15 bg-slate-950/80 outline-0",
				"transition-colors highlighted:border-accent highlighted:bg-accent",
				// on tv, ok presses it while the controls are hidden
				Platform.isTV && !isVisible && "border-accent bg-accent",
				upNext ? "p-1.5 pr-4" : "h-11 px-4 tv:h-12",
				className,
			)}
		>
			{upNext ? (
				<>
					<Image
						src={upNext.thumbnail}
						quality="low"
						className="h-11 w-20 rounded-lg tv:h-13 tv:w-23"
					/>
					<View>
						<P className="font-headers text-[10px] font-semibold tracking-widest text-slate-300 uppercase dark:text-slate-300">
							{[t("player.up-next"), upNext.entryNumber]
								.filter((x) => x)
								.join(" · ")}
						</P>
						<P className="font-headers font-semibold text-slate-50 dark:text-slate-50">
							{t("player.play-now")}
							<P className="text-sm font-normal text-slate-300 tabular-nums dark:text-slate-300">
								{`  ${toTimerString(left)}`}
							</P>
						</P>
					</View>
				</>
			) : (
				<>
					<Icon
						icon={SkipNext}
						className="h-5 w-5 fill-slate-50 dark:fill-slate-50"
					/>
					<P className="font-headers font-semibold text-slate-50 dark:text-slate-50">
						{t("player.chapters.skip", { type: chapter.type })}
					</P>
				</>
			)}
			{Platform.isTV && !isVisible && (
				<P className="rounded bg-slate-50/20 px-1.5 font-headers text-[10px] font-semibold text-slate-50 dark:text-slate-50">
					OK
				</P>
			)}
			<View className="absolute right-2 bottom-1 left-2 h-0.5 overflow-hidden rounded-full bg-slate-50/25">
				<View
					className="h-full bg-slate-50"
					style={{ width: `${Math.min(1, left / Math.max(total, 1)) * 100}%` }}
				/>
			</View>
		</PressableFeedback>
	);
};
