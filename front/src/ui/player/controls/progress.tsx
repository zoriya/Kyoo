import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, type TextProps, useWindowDimensions } from "react-native";
import { usePlayer, usePlayerState } from "react-native-omni";
import { useDLE } from "~/data";
import type { Chapter } from "~/models";
import { P, Slider, Tooltip } from "~/primitives";
import { Info } from "~/ui/info";
import { cn, useQueryState } from "~/utils";
import { seekPlayerTo } from "../imperative";
import { ScrubberTooltip, useScrubber } from "../scrubber";

export const ProgressBar = ({
	chapters,
	seek,
	setSeek,
	setSeeking,
	hasTVPreferredFocus,
	seekOnFocus,
}: {
	chapters?: Chapter[];
	seek: number | null;
	setSeek: (v: number | null) => void;
	setSeeking?: (v: boolean) => void;
	hasTVPreferredFocus?: boolean;
	seekOnFocus?: { direction: number; held: boolean };
}) => {
	const [slug] = useQueryState<string>("slug", undefined!);
	const { data } = useDLE(Info.infoQuery(slug));
	const scrubber = useScrubber(slug);

	const player = usePlayer();
	// only refresh when the slider would visually move by ~1px (once per second
	// at most), instead of every second regardless of the video's length.
	const { width } = useWindowDimensions();
	const refreshInterval = data ? Math.max(1, data.durationSeconds / width) : 1;
	const progress = usePlayerState("currentTime", refreshInterval);
	const buffer = usePlayerState("buffered");

	const { t } = useTranslation();
	const [hoverProgress, setHoverProgress] = useState<number | null>(null);
	const [layout, setLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });
	const percent = hoverProgress! / (data?.durationSeconds ?? 1);

	const duration = data?.durationSeconds;
	const segments = useMemo(() => {
		const ret: { start: number; end: number; label?: string }[] = [];
		if (!chapters?.length || !duration) return ret;
		let at = 0;
		// hermes has no toSorted (checked on the chromecast: "undefined is not a function")
		for (const chapter of [...chapters].sort(
			(a, b) => a.startTime - b.startTime,
		)) {
			const start = Math.max(chapter.startTime, at);
			const end = Math.min(chapter.endTime, duration);
			if (end <= start) continue;
			if (start > at) ret.push({ start: at, end: start });
			ret.push({
				start,
				end,
				label:
					chapter.type !== "content"
						? t(`settings.playback.chapterSkip.types.${chapter.type}`)
						: undefined,
			});
			at = end;
		}
		if (at < duration) ret.push({ start: at, end: duration });
		return ret;
	}, [chapters, duration, t]);

	return (
		<>
			<Slider
				progress={seek ?? progress}
				subtleProgress={buffer}
				max={data?.durationSeconds}
				// same as seeking with left/right while the controls are hidden
				step={10}
				seekOnFocus={seekOnFocus}
				startSeek={() => {
					// the controls must not auto-hide mid drag, it would unmount the slider
					setSeeking?.(true);
					player.pause();
				}}
				setProgress={setSeek}
				endSeek={() => {
					if (seek !== null) seekPlayerTo(player, seek);
					setTimeout(() => player.play(), 10);
					setSeek(null);
					setSeeking?.(false);
				}}
				cancelSeek={() => {
					setSeek(null);
					setSeeking?.(false);
					player.play();
				}}
				onHover={setHoverProgress}
				onMeasure={setLayout}
				segments={segments}
				hasTVPreferredFocus={Platform.isTV && hasTVPreferredFocus}
				// @ts-expect-error dataSet is web only and not typed
				dataSet={{ tooltipId: "progress-scrubber" }}
			/>
			<Tooltip
				id={"progress-scrubber"}
				isOpen={hoverProgress !== null}
				place="top"
				// window coordinates, the clamp below works with those
				positionStrategy="fixed"
				middlewares={tooltipMiddlewares}
				position={{
					x: layout.x + layout.width * percent,
					y: layout.y,
				}}
				render={() =>
					hoverProgress !== null ? (
						<ScrubberTooltip
							seconds={hoverProgress}
							progress={progress}
							chapters={chapters}
							scrubber={scrubber}
						/>
					) : null
				}
				opacity={1}
				noArrow
				style={{ padding: 0, background: "transparent" }}
			/>
		</>
	);
};

// always above the bar, kept inside the window. the default flips it to a side
// when it overflows on the left or right.
const tooltipMiddlewares = [
	{
		name: "above",
		fn: ({
			x,
			y,
			rects,
		}: {
			x: number;
			y: number;
			rects: { floating: { width: number } };
		}) => ({
			x: Math.max(8, Math.min(x, window.innerWidth - rects.floating.width - 8)),
			y: y - 16,
		}),
	},
];

export const ProgressText = ({
	seek,
	remaining,
	className,
	...props
}: { seek?: number | null; remaining?: boolean } & TextProps) => {
	const progress = usePlayerState("currentTime");
	const [slug] = useQueryState<string>("slug", undefined!);
	const { data } = useDLE(Info.infoQuery(slug));
	const time = seek ?? progress;
	const duration = data?.durationSeconds;

	return (
		<P
			className={cn(
				"font-headers text-sm font-semibold text-slate-200 tabular-nums dark:text-slate-200 tv:text-base",
				className,
			)}
			{...props}
		>
			{remaining
				? `−${toTimerString(duration !== undefined ? Math.max(0, duration - time) : undefined, duration)}`
				: toTimerString(time, duration)}
		</P>
	);
};

export const toTimerString = (timer?: number, duration?: number) => {
	if (!duration) duration = timer;
	if (timer === undefined || !Number.isFinite(timer)) return "??:??";

	const h = Math.floor(timer / 3600);
	const min = Math.floor((timer / 60) % 60);
	const sec = Math.floor(timer % 60);
	const fmt = (n: number) => n.toString().padStart(2, "0");

	return h !== 0 || (duration && duration >= 3600)
		? `${fmt(h)}:${fmt(min)}:${fmt(sec)}`
		: `${fmt(min)}:${fmt(sec)}`;
};
