import Download from "@material-symbols/svg-400/rounded/download.svg";
import InfoIcon from "@material-symbols/svg-400/rounded/info.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { useDLE } from "~/data";
import type { Entry } from "~/models";
import {
	Button,
	IconButton,
	Link,
	P,
	Popup,
	Radio,
	Skeleton,
	SubP,
	tooltip,
} from "~/primitives";
import { useLanguageName } from "~/track-utils";
import { useDownloadAction } from "~/ui/downloads/button";
import { canDownload } from "~/ui/downloads/download";
import { Info } from "~/ui/info";
import { cn } from "~/utils";

export type EntrySelectEntry = {
	displayNumber: string | null;
	name: string | null;
	videos: NonNullable<Entry["videos"]>;
	download?: boolean;
	// the video the user last watched, preselected & tagged
	lastPlayed?: string | null;
};

const Tag = ({ label }: { label: string }) => (
	<View className="rounded-md bg-outline px-1.75 py-0.5">
		<P className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
			{label}
		</P>
	</View>
);

const InfoChips = ({ slug }: { slug: string }) => {
	const { t } = useTranslation();
	const getLanguageName = useLanguageName();
	const { data: info, loading } = useDLE(Info.infoQuery(slug), {
		returnError: true,
	});

	return info ? (
		<View className="flex-row flex-wrap gap-1">
			{[
				info.videos[0] && `${info.videos[0].height}p`,
				info.videos[0]?.codec,
				...new Set(
					info.audios
						.map((x) => x.language)
						.filter((x) => x)
						.map((x) => getLanguageName(x!) ?? x),
				),
				info.subtitles.length > 0 &&
					t("mediainfo.subtitleCount", {
						count: info.subtitles.length,
					}),
			]
				.filter((x): x is string => !!x)
				.map((x) => (
					<Tag key={x} label={x} />
				))}
		</View>
	) : (
		loading && (
			<View className="flex-row gap-1">
				<Skeleton variant="custom" className="h-5 w-12 rounded-md" />
				<Skeleton variant="custom" className="h-5 w-12 rounded-md" />
				<Skeleton variant="custom" className="h-5 w-20 rounded-md" />
			</View>
		)
	);
};

const VersionCard = ({
	video,
	selected,
	initial,
	last,
	download,
	onSelect,
	onPlay,
}: {
	video: EntrySelectEntry["videos"][number];
	selected: boolean;
	initial: boolean;
	last: boolean;
	download?: boolean;
	onSelect: () => void;
	onPlay?: (videoSlug: string) => void;
}) => {
	const { t } = useTranslation();
	const router = useRouter();
	const downloadAction = useDownloadAction([video.slug]);

	return (
		<Radio
			selected={selected}
			hasTVPreferredFocus={initial}
			onSelect={
				selected && !download
					? () =>
							onPlay ? onPlay(video.slug) : router.push(`/watch/${video.slug}`)
					: onSelect
			}
			className={cn(
				"h-auto items-start gap-3 overflow-hidden rounded-xl border-2 p-3",
				selected
					? "border-accent-bright bg-selected"
					: "border-outline bg-card",
				"highlighted:border-accent-bright highlighted:bg-selected-highlight",
			)}
		>
			<View className="min-w-0 flex-1 gap-1">
				<View className="flex-row flex-wrap items-center gap-1.5">
					<P className="shrink font-semibold">{video.path.split("/").pop()}</P>
					<Tag label={t("show.version", { number: video.version })} />
					{last && (
						<View className="rounded-md bg-selected px-1.75 py-0.5">
							<P className="text-[11px] font-semibold text-accent-bright">
								{t("show.lastPlayed")}
							</P>
						</View>
					)}
					{video.part !== null && (
						<Tag label={t("show.part", { number: video.part })} />
					)}
				</View>
				<InfoChips slug={video.slug} />
				<SubP numberOfLines={1} className="text-xs">
					{video.path.slice(0, video.path.lastIndexOf("/") + 1)}
				</SubP>
			</View>
			{!Platform.isTV && (
				<View className="-my-2 flex-row">
					{canDownload && (
						<IconButton
							icon={downloadAction.icon ?? Download}
							onPress={downloadAction.onPress}
							{...tooltip(t("home.episodeMore.download"))}
						/>
					)}
					<IconButton
						icon={InfoIcon}
						as={Link}
						href={`/info/${video.slug}`}
						{...tooltip(t("home.episodeMore.mediainfo"))}
					/>
				</View>
			)}
		</Radio>
	);
};

const Picker = ({
	entry,
	onClose,
	onPlay,
}: {
	entry: EntrySelectEntry;
	onClose: () => void;
	onPlay?: (videoSlug: string) => void;
}) => {
	const { t } = useTranslation();
	const [initial] = useState(() => {
		const last = entry.videos.findIndex((x) => x.id === entry.lastPlayed);
		if (last !== -1) return last;
		const newest = Math.max(...entry.videos.map((x) => x.version));
		return entry.videos.findIndex((x) => x.version === newest);
	});
	const [selected, setSelected] = useState(initial);
	const downloadAction = useDownloadAction([entry.videos[selected].slug]);

	return (
		<Popup
			title={entry.download ? t("show.downloadWhich") : t("show.chooseVersion")}
			close={onClose}
			className="px-6 pt-0"
		>
			<View className="gap-3.5">
				<P className="text-[13px] text-slate-500 dark:text-slate-400">
					{[entry.displayNumber, entry.name].filter((x) => x).join(" · ")}
				</P>
				<View
					role="radiogroup"
					aria-label={t("show.versions")}
					className="gap-2"
				>
					{entry.videos.map((x, i) => (
						<VersionCard
							key={x.id}
							video={x}
							selected={i === selected}
							initial={i === initial}
							last={x.id === entry.lastPlayed}
							download={entry.download}
							onSelect={() => setSelected(i)}
							onPlay={onPlay}
						/>
					))}
				</View>
				<Button
					as={Link}
					href={
						entry.download && Platform.OS === "web"
							? `/api/videos/${entry.videos[selected].slug}/direct`
							: entry.download || onPlay
								? null
								: `/watch/${entry.videos[selected].slug}`
					}
					download={entry.download && Platform.OS === "web"}
					onPress={
						entry.download && Platform.OS !== "web"
							? downloadAction.onPress
							: !entry.download && onPlay
								? () => onPlay(entry.videos[selected].slug)
								: undefined
					}
					icon={entry.download ? Download : PlayArrow}
					text={
						entry.download ? t("home.episodeMore.download") : t("show.play")
					}
					className="self-end max-md:self-stretch"
				/>
			</View>
		</Popup>
	);
};

export const EntrySelect = ({
	entry,
	onClose,
	onPlay,
}: {
	entry: EntrySelectEntry | null;
	onClose: () => void;
	// play the chosen video in place instead of navigating to its watch page
	onPlay?: (videoSlug: string) => void;
}) => {
	if (!entry) return null;
	return <Picker entry={entry} onClose={onClose} onPlay={onPlay} />;
};
