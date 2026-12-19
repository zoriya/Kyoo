import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions, View } from "react-native";
import { usePlayerState } from "react-native-omni";
import { z } from "zod/v4";
import { type QuerySchema, useDLE } from "~/data";
import type { Chapter } from "~/models";
import { P, Sprite, SubP } from "~/primitives";
import { useToken } from "~/providers/account-context";
import { cn, useQueryState } from "~/utils";
import { toTimerString } from "./controls/progress";

type Thumb = {
	from: number;
	to: number;
	url: string;
	x: number;
	y: number;
	width: number;
	height: number;
};

const parseTs = (time: string) => {
	const times = time.split(":");
	return (
		(Number.parseInt(times[0], 10) * 3600 +
			Number.parseInt(times[1], 10) * 60 +
			Number.parseFloat(times[2])) *
		1000
	);
};

// the vtt is plain text, kept as is: nothing to normalize. a `key` without a
// `pk` is how data-client allows a string response for a schema
const Thumbnails: QuerySchema<string> & { key: string } = {
	key: "Thumbnails",
	normalize: (input: string) => input,
	denormalize: (input) => input as string,
	queryKey: () => undefined,
	parser: z.string(),
};

export const useScrubber = (videoSlug: string) => {
	const { apiUrl } = useToken();
	const { data: vtt } = useDLE(
		{
			path: ["api", "videos", videoSlug, "thumbnails.vtt"],
			schema: Thumbnails,
		},
		{ returnError: true },
	);

	const info = useMemo(() => {
		if (!vtt) return [];

		const lines = vtt.split("\n").filter((x) => x);
		lines.shift();
		/* lines now contains something like
		 *
		 * 00:00:00.000 --> 00:00:01.000
		 * image1.png#xywh=0,0,190,120
		 * 00:00:01.000 --> 00:00:02.000
		 * image1.png#xywh=190,0,190,120
		 */

		const ret = new Array<Thumb>(lines.length / 2);
		for (let i = 0; i < ret.length; i++) {
			const times = lines[i * 2].split(" --> ");
			const url = lines[i * 2 + 1].split("#xywh=");
			const xywh = url[1].split(",").map((x) => Number.parseInt(x, 10));
			ret[i] = {
				from: parseTs(times[0]),
				to: parseTs(times[1]),
				url: `${apiUrl}${url[0]}`,
				x: xywh[0],
				y: xywh[1],
				width: xywh[2],
				height: xywh[3],
			};
		}
		return ret;
	}, [apiUrl, vtt]);

	const last = info?.[info.length - 1];
	return {
		info,
		stats: last
			? {
					rows: last.y / last.height + 1,
					columns: Math.max(...info.map((x) => x.x)) / last.width + 1,
					width: last.width,
					height: last.height,
				}
			: null,
	} as const;
};

const ChapterBadge = ({ chapter }: { chapter?: Chapter }) => {
	const { t } = useTranslation();
	if (!chapter || chapter.type === "content") return null;
	return (
		<P className="rounded-full bg-accent px-2 font-headers text-[10px] font-semibold tracking-widest text-slate-50 uppercase dark:text-slate-50">
			{t(`settings.playback.chapterSkip.types.${chapter.type}`)}
		</P>
	);
};

export const ScrubberTooltip = ({
	scrubber: { info, stats },
	chapters,
	seconds,
	progress,
}: {
	scrubber: ReturnType<typeof useScrubber>;
	chapters?: Chapter[];
	seconds: number;
	progress: number;
}) => {
	const current =
		info.findLast((x) => x.from <= seconds * 1000 && seconds * 1000 < x.to) ??
		info[info.length - 1];
	const chapter = chapters?.findLast(
		(x) => x.startTime <= seconds && seconds < x.endTime,
	);
	const delta = seconds - progress;

	return (
		<View className="items-center">
			{current && (
				<Sprite
					src={current.url}
					alt={""}
					width={current.width}
					height={current.height}
					x={current.x}
					y={current.y}
					columns={stats!.columns}
					rows={stats!.rows}
					className="rounded-lg border border-slate-50/15 shadow-xl shadow-black/60"
				/>
			)}
			<P className="mt-2 font-headers text-lg font-semibold text-slate-50 tabular-nums [text-shadow:0_1px_8px_rgb(0_0_0/0.7)] dark:text-slate-50">
				{toTimerString(seconds)}
			</P>
			<View className="flex-row items-center gap-2">
				<SubP className="text-slate-300 tabular-nums [text-shadow:0_1px_8px_rgb(0_0_0/0.7)] dark:text-slate-300">
					{`${delta < 0 ? "−" : "+"}${toTimerString(Math.abs(delta))}`}
				</SubP>
				{chapter?.type === "content" && chapter.name ? (
					<SubP className="text-slate-300 dark:text-slate-300">
						{chapter.name}
					</SubP>
				) : (
					<ChapterBadge chapter={chapter} />
				)}
			</View>
		</View>
	);
};

export const Filmstrip = ({
	seek,
	chapters,
}: {
	seek: number;
	chapters?: Chapter[];
}) => {
	const progress = usePlayerState("currentTime");
	const [slug] = useQueryState<string>("slug", undefined!);
	const { info, stats } = useScrubber(slug);
	const { width } = useWindowDimensions();
	const big = width / 4;
	const small = width * 0.1375;
	const delta = seek - progress;
	const chapter = chapters?.findLast(
		(x) => x.startTime <= seek && seek < x.endTime,
	);

	return (
		<View className="items-center gap-4 pb-4">
			<View className="flex-row items-center gap-3 rounded-full bg-black/75 px-5 py-1.5">
				<P className="font-headers text-2xl font-semibold text-slate-50 tabular-nums dark:text-slate-50">
					{toTimerString(seek)}
				</P>
				<SubP className="text-slate-300 tabular-nums dark:text-slate-300">
					{`${delta < 0 ? "−" : "+"}${toTimerString(Math.abs(delta))}`}
				</SubP>
				<ChapterBadge chapter={chapter} />
			</View>
			{stats && (
				<View className="flex-row items-center gap-4">
					{[-3, -2, -1, 0, 1, 2, 3].map((k) => {
						const at = seek + k * 10;
						const w = k === 0 ? big : small;
						if (at < 0 || at > info[info.length - 1].to / 1000)
							return <View key={k} style={{ width: w }} />;
						const thumb =
							info.findLast((x) => x.from <= at * 1000 && at * 1000 < x.to) ??
							info[info.length - 1];
						const scale = w / stats.width;
						return (
							<View
								key={k}
								className={cn(
									"overflow-hidden rounded-lg bg-slate-800",
									k === 0 ? "border-3 border-accent" : "opacity-55",
								)}
								style={{ width: w, height: stats.height * scale }}
							>
								{thumb && (
									<Sprite
										src={thumb.url}
										alt=""
										width={thumb.width}
										height={thumb.height}
										x={thumb.x}
										y={thumb.y}
										columns={stats.columns}
										rows={stats.rows}
										style={{
											transform: [{ scale }],
											transformOrigin: "top left",
										}}
									/>
								)}
							</View>
						);
					})}
				</View>
			)}
		</View>
	);
};

export const BottomScrubber = ({
	chapters,
	seek,
}: {
	chapters?: Chapter[];
	seek: number;
}) => {
	const [slug] = useQueryState<string>("slug", undefined!);
	const { info, stats } = useScrubber(slug);

	const duration = usePlayerState("duration");
	const [viewportWidth, setViewportWidth] = useState(0);

	const width = stats?.width ?? 1;
	const offset = duration ? (seek / duration) * width * info.length : 0;
	const chapter = chapters?.findLast(
		(x) => x.startTime <= seek && seek < x.endTime,
	);

	const sprites = useMemo(
		() =>
			info.map((thumb) => (
				<Sprite
					key={thumb.to}
					src={thumb.url}
					alt=""
					width={thumb.width}
					height={thumb.height}
					x={thumb.x}
					y={thumb.y}
					columns={stats!.columns}
					rows={stats!.rows}
				/>
			)),
		[info, stats],
	);

	return (
		<View
			className="overflow-hidden rounded-xl"
			onLayout={(e) => setViewportWidth(e.nativeEvent.layout.width)}
		>
			<View
				className="flex-row"
				style={{
					transform: [{ translateX: viewportWidth / 2 - offset - width / 2 }],
				}}
			>
				{sprites}
			</View>
			<View className="absolute inset-y-0 left-1/2 -ml-px w-0.5 bg-accent" />
			<View className="absolute inset-x-0 bottom-2 items-center">
				<View className="flex-row items-center gap-2 rounded-full bg-black/75 px-3 py-1">
					<P className="font-headers font-semibold text-slate-50 tabular-nums dark:text-slate-50">
						{toTimerString(seek)}
					</P>
					{chapter?.type === "content" && chapter.name ? (
						<SubP
							numberOfLines={1}
							className="shrink text-slate-300 dark:text-slate-300"
						>
							{chapter.name}
						</SubP>
					) : (
						<ChapterBadge chapter={chapter} />
					)}
				</View>
			</View>
		</View>
	);
};
