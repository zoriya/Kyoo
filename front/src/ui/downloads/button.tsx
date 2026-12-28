import Delete from "@material-symbols/svg-400/rounded/delete.svg";
import DownloadIcon from "@material-symbols/svg-400/rounded/download.svg";
import DownloadDone from "@material-symbols/svg-400/rounded/download_done.svg";
import Downloading from "@material-symbols/svg-400/rounded/downloading.svg";
import ErrorIcon from "@material-symbols/svg-400/rounded/error.svg";
import HourglassTop from "@material-symbols/svg-400/rounded/hourglass_top.svg";
import Pause from "@material-symbols/svg-400/rounded/pause.svg";
import PauseCircle from "@material-symbols/svg-400/rounded/pause_circle.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow.svg";
import Refresh from "@material-symbols/svg-400/rounded/refresh.svg";
import VideoSettings from "@material-symbols/svg-400/rounded/video_settings.svg";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { ToastAndroid, View } from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import { useMutation } from "~/data";
import { type Entry, humanFileSize, type Page } from "~/models";
import { Icon, P, tooltip, useAlert } from "~/primitives";
import { cn } from "~/utils";
import {
	canDownload,
	deleteDownload,
	pauseDownload,
	resumeDownload,
	useDownloadPercent,
	useDownloads,
	useDownloadVideo,
} from "./download";

const icons = {
	pending: HourglassTop,
	preparing: VideoSettings,
	queued: HourglassTop,
	downloading: Downloading,
	paused: PauseCircle,
	done: DownloadDone,
	failed: ErrorIcon,
};

export const useDownloadAction = (slugs: string[]) => {
	const { t } = useTranslation();
	const alert = useAlert();
	const download = useDownloads().find((x) => slugs.includes(x.slug));
	const downloadVideo = useDownloadVideo();

	const percent = useDownloadPercent(download);
	const router = useRouter();

	const start = () => downloadVideo(slugs[0], download?.quality);
	const onPress = () => {
		if (!download) return start();
		const entry = download.video.entries?.[0];
		alert({
			icon: icons[download.status],
			title: entry
				? `${entryDisplayNumber(entry)} ${entry.name ?? ""}`.trim()
				: (download.video.show?.name ?? download.video.path),
			message: [
				entry && download.video.show?.name,
				[
					t(`downloads.status.${download.status}`),
					(download.status === "downloading" ||
						download.status === "preparing" ||
						download.status === "paused") &&
						`${percent}%`,
					download.quality === "original"
						? t("downloads.original")
						: download.quality,
					download.size && humanFileSize(download.size),
				]
					.filter((x) => x)
					.join(" · "),
				download.error,
			]
				.filter((x) => x)
				.join("\n"),
			buttons: [
				{ text: t("misc.close"), style: "cancel" },
				{
					text:
						download.status === "done" || download.status === "failed"
							? t("misc.delete")
							: t("downloads.cancel"),
					icon: Delete,
					style: "destructive",
					onPress: () => deleteDownload(download),
				},
				...(download.status === "failed"
					? [{ text: t("downloads.retry"), icon: Refresh, onPress: start }]
					: download.status === "paused"
						? [
								{
									text: t("downloads.resume"),
									icon: PlayArrow,
									onPress: () => resumeDownload(download),
								},
							]
						: download.status === "done"
							? [
									{
										text: t("show.play"),
										icon: PlayArrow,
										onPress: () => router.push(`/watch/${download.slug}`),
									},
								]
							: [
									{
										text: t("downloads.pause"),
										icon: Pause,
										onPress: () => pauseDownload(download),
									},
								]),
			],
		});
	};
	return {
		download,
		label: download
			? t(`downloads.status.${download.status}`)
			: t("home.episodeMore.download"),
		icon: download ? icons[download.status] : DownloadIcon,
		onPress,
	};
};

export const useDownloadSeason = (serie: string, season: number) => {
	const { t } = useTranslation();
	const downloads = useDownloads();
	const downloadVideo = useDownloadVideo();
	const { mutate: get } = useMutation((next?: string) => ({
		method: "GET",
		path: ["api", "series", serie, "entries"],
		params: next
			? { next }
			: {
					filter: `seasonNumber eq ${season} and isAvailable eq true`,
					sort: "order",
					limit: 250,
				},
	}));

	return async () => {
		const entries: Pick<Entry, "videos" | "progress">[] = [];
		let next: string | undefined;
		do {
			const page = (await get(next)) as Page<(typeof entries)[number]>;
			entries.push(...page.items);
			next = page.next ?? undefined;
		} while (next);
		const slugs = entries.flatMap((x) => {
			if (!x.videos?.length) return [];
			// already downloaded (one of its versions)
			if (
				downloads.some(
					(d) => d.status !== "failed" && x.videos!.some((v) => v.id === d.id),
				)
			)
				return [];
			const video =
				x.videos.find((v) => v.id === x.progress?.videoId) ?? x.videos[0];
			return [video.slug];
		});
		if (!slugs.length)
			return ToastAndroid.show(t("downloads.seasonDone"), ToastAndroid.SHORT);
		await downloadVideo(slugs);
	};
};

export const DownloadStatus = ({
	videoIds,
	className,
}: {
	videoIds: string[];
	className?: string;
}) => {
	const { t } = useTranslation();
	const download = useDownloads().find((x) => videoIds.includes(x.id));
	const percent = useDownloadPercent(download);

	if (!canDownload || !download) return null;
	return (
		<View
			className={cn(
				"absolute flex-row items-center gap-1 rounded-full bg-gray-800/70 p-1",
				className,
			)}
			{...tooltip(t(`downloads.status.${download.status}`))}
		>
			<Icon
				icon={icons[download.status]}
				className={cn(
					"h-4 w-4 fill-slate-200 dark:fill-slate-200",
					download.status === "failed" && "fill-red-500 dark:fill-red-500",
				)}
			/>
			{(download.status === "downloading" ||
				download.status === "preparing" ||
				download.status === "paused") && (
				<P className="pr-1 text-xs font-semibold text-slate-200 dark:text-slate-200">
					{percent}%
				</P>
			)}
		</View>
	);
};

export const DownloadedBadge = ({
	showId,
	className,
}: {
	showId: string;
	className?: string;
}) => {
	const { t } = useTranslation();
	const downloaded = useDownloads().some(
		(x) => x.status === "done" && x.video.show?.id === showId,
	);

	if (!canDownload || !downloaded) return null;
	return (
		<View
			className={cn("absolute rounded-full bg-gray-800/70 p-1", className)}
			{...tooltip(t("downloads.status.done"))}
		>
			<Icon icon={DownloadDone} className="h-4 w-4 fill-slate-200" />
		</View>
	);
};
