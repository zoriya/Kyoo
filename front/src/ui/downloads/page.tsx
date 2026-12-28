import Delete from "@material-symbols/svg-400/rounded/delete.svg";
import DownloadIcon from "@material-symbols/svg-400/rounded/download.svg";
import MoreVert from "@material-symbols/svg-400/rounded/more_vert.svg";
import Pause from "@material-symbols/svg-400/rounded/pause.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow.svg";
import Refresh from "@material-symbols/svg-400/rounded/refresh.svg";
import { type ReactNode, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EntryLine, entryDisplayNumber } from "~/components/entries";
import { ShowMenu } from "~/components/items/context-menus";
import { useCached } from "~/data";
import { humanFileSize, type Show } from "~/models";
import {
	H1,
	H3,
	IconButton,
	Link,
	Menu,
	P,
	Poster,
	PressableFeedback,
	SubP,
	tooltip,
	useAlert,
} from "~/primitives";
import { EmptyView } from "~/ui/empty-view";
import { Player } from "~/ui/player";
import { displayRuntime, exhaustiveCheck } from "~/utils";
import {
	type Download,
	deleteDownload,
	pauseDownload,
	resumeDownload,
	useDownloads,
	useDownloadVideo,
} from "./download";

const summary = (count: string, downloads: Download[]) =>
	`${count} · ${humanFileSize(downloads.reduce((acc, x) => acc + (x.size ?? 0), 0))}`;

const DownloadAction = ({ download }: { download: Download }) => {
	const { t } = useTranslation();
	const downloadVideo = useDownloadVideo();

	switch (download.status) {
		case "done":
			return null;
		case "failed":
			return (
				<IconButton
					icon={Refresh}
					onPress={() => downloadVideo(download.slug, download.quality)}
					{...tooltip(t("downloads.retry"))}
				/>
			);
		case "paused":
			return (
				<IconButton
					icon={PlayArrow}
					onPress={() => resumeDownload(download)}
					{...tooltip(t("downloads.resume"))}
				/>
			);
		case "pending":
		case "preparing":
		case "queued":
		case "downloading":
			return (
				<IconButton
					icon={Pause}
					onPress={() => pauseDownload(download)}
					{...tooltip(t("downloads.pause"))}
				/>
			);
		default:
			return exhaustiveCheck(download.status);
	}
};

const DownloadLine = ({ download }: { download: Download }) => {
	const { t } = useTranslation();
	const cached = useCached(Player.query(download.slug));

	return (
		<View className="w-full max-w-7xl self-center px-4 max-md:px-2 md:px-10">
			<EntryLine
				id={download.video.entries?.[0]?.id ?? download.video.id}
				kind={download.video.entries?.[0]?.kind ?? "movie"}
				slug={download.video.entries?.[0]?.slug ?? download.slug}
				serieSlug={
					download.video.show?.kind === "serie"
						? download.video.show.slug
						: null
				}
				// downloads in progress are not under their show
				showName={
					download.status !== "done" && download.video.entries?.[0]
						? download.video.show?.name
						: undefined
				}
				displayNumber={
					download.video.entries?.[0]
						? entryDisplayNumber(download.video.entries[0])
						: ""
				}
				name={
					download.video.entries?.[0]?.name ??
					download.video.show?.name ??
					download.video.path
				}
				description={null}
				thumbnail={
					download.video.entries?.[0]?.thumbnail ??
					download.video.show?.thumbnail ??
					null
				}
				airDate={null}
				runtime={null}
				watchedPercent={cached?.progress?.percent ?? null}
				href={download.status === "done" ? `/watch/${download.slug}` : null}
				videos={[{ ...download.video, slug: download.slug }]}
				meta={[
					download.status === "done"
						? displayRuntime(download.video.entries?.[0]?.runtime ?? null)
						: t(`downloads.status.${download.status}`),
					download.video.part !== null &&
						t("show.part", { number: download.video.part }),
					download.quality !== "original" && download.quality,
					download.status === "done"
						? download.size && humanFileSize(download.size)
						: download.error,
				]
					.filter((x) => x)
					.join(" · ")}
				action={<DownloadAction download={download} />}
				className="py-1.5"
			/>
		</View>
	);
};

const SectionLabel = ({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) => {
	return (
		<View className="w-full max-w-7xl flex-row items-center justify-between gap-2 self-center px-7 pt-4 pb-1 max-md:px-5 md:px-13">
			<P className="text-xs font-semibold tracking-wider text-accent uppercase dark:text-purple-300">
				{label}
			</P>
			{children}
		</View>
	);
};

const ShowHeader = ({
	show,
	downloads,
}: {
	show: Show;
	downloads: Download[];
}) => {
	const { t } = useTranslation();
	const alert = useAlert();
	const all = useDownloads().filter((x) => x.video.show?.id === show.id);

	return (
		<View className="border-y border-outline bg-selected">
			<View className="w-full max-w-7xl flex-row items-center self-center pr-5 max-md:pr-3 md:pr-11">
				<Link
					href={`/${show.kind}s/${show.slug}`}
					className="group flex-1 flex-row items-center gap-3 py-2.5 pl-7 max-md:pl-5 md:pl-13"
				>
					<Poster
						src={show.poster}
						quality="low"
						className="w-10 rounded ring-highlight group-highlighted:ring-3"
					/>
					<View className="flex-1">
						<H3
							numberOfLines={1}
							className="text-lg group-highlighted:underline"
						>
							{show.name}
						</H3>
						<SubP>
							{summary(
								show.kind === "serie"
									? t("show.episodeCount", { count: downloads.length })
									: t("downloads.count", { count: downloads.length }),
								downloads,
							)}
						</SubP>
					</View>
				</Link>
				<Menu Trigger={IconButton} icon={MoreVert} {...tooltip(t("misc.more"))}>
					{() => (
						<ShowMenu
							id={show.id}
							kind={show.kind}
							slug={show.slug}
							name={show.name}
							showWatchlist
							showDetails
						>
							<Menu.Item
								label={t("downloads.deleteShow")}
								icon={Delete}
								onSelect={() =>
									alert({
										icon: Delete,
										title: t("downloads.deleteShow"),
										message: t("downloads.deleteShowMessage", {
											count: all.length,
											name: show.name,
										}),
										buttons: [
											{ text: t("misc.cancel"), style: "cancel" },
											{
												text: t("misc.delete"),
												icon: Delete,
												style: "destructive",
												onPress: () => {
													for (const x of all) deleteDownload(x);
												},
											},
										],
									})
								}
							/>
						</ShowMenu>
					)}
				</Menu>
			</View>
		</View>
	);
};

type Row =
	// not a margin on the show header, it would stay when it's sticky
	| { kind: "space"; key: string }
	| { kind: "show"; show: Show; downloads: Download[] }
	// 0 for specials (and movies of a serie)
	| { kind: "season"; key: string; season: number; downloads: Download[] }
	| { kind: "download"; download: Download };

export const DownloadsPage = () => {
	const { t } = useTranslation();
	const insets = useSafeAreaInsets();
	const downloadVideo = useDownloadVideo();
	const all = useDownloads();
	const { downloads, inProgress, failed, rows, sticky } = useMemo(() => {
		const downloads = [...all].sort(
			(a, b) =>
				(a.video.entries?.[0]?.order ?? 0) - (b.video.entries?.[0]?.order ?? 0),
		);
		const inProgress = downloads
			.filter((x) => x.status !== "done")
			// failed ones last
			.sort(
				(a, b) =>
					Number(a.status === "failed") - Number(b.status === "failed") ||
					a.createdAt - b.createdAt,
			);
		const rows: Row[] = [
			...Map.groupBy(
				downloads.filter((x) => x.status === "done"),
				(x) => x.video.show?.id ?? x.id,
			).values(),
		].flatMap((items): Row[] => {
			const show = items[0].video.show;
			return [
				{ kind: "space", key: `${items[0].id}-space` },
				...(show ? [{ kind: "show" as const, show, downloads: items }] : []),
				...(show?.kind === "serie"
					? [
							...Map.groupBy(items, (x) => {
								const entry = x.video.entries?.[0];
								return entry?.kind === "episode" ? entry.seasonNumber : 0;
							}),
						]
							// specials after the seasons
							.sort(([a], [b]) => (a || Infinity) - (b || Infinity))
							.flatMap(([season, downloads]): Row[] => [
								{
									kind: "season",
									key: `${show.id}-${season}`,
									season,
									downloads,
								},
								...downloads.map((x) => ({
									kind: "download" as const,
									download: x,
								})),
							])
					: items.map((x) => ({ kind: "download" as const, download: x }))),
			];
		});
		return {
			downloads,
			inProgress,
			failed: inProgress.filter((x) => x.status === "failed"),
			rows,
			sticky: rows.flatMap((x, i) => (x.kind === "show" ? [i + 1] : [])),
		};
	}, [all]);

	return (
		<ScrollView
			stickyHeaderIndices={sticky}
			contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
		>
			<View>
				<View className="w-full max-w-7xl self-center px-7 pt-4 pb-2 max-md:px-5 md:px-13">
					<H1 className="text-3xl">{t("downloads.title")}</H1>
					{downloads.length > 0 ? (
						<SubP>
							{summary(
								t("downloads.count", { count: downloads.length }),
								downloads,
							)}
						</SubP>
					) : (
						<EmptyView
							icon={DownloadIcon}
							title={t("downloads.empty-title")}
							message={t("downloads.empty")}
							action={{ text: t("downloads.empty-action"), href: "/browse" }}
						/>
					)}
				</View>
				{inProgress.length > 0 && (
					<SectionLabel label={t("downloads.inProgress")}>
						{failed.length > 0 && (
							<PressableFeedback
								onPress={async () => {
									for (const x of failed)
										await downloadVideo(x.slug, x.quality);
								}}
								className="-mr-2 rounded px-2 py-1"
							>
								<P className="text-xs font-semibold text-accent dark:text-purple-300">
									{t("downloads.retryFailed", { count: failed.length })}
								</P>
							</PressableFeedback>
						)}
					</SectionLabel>
				)}
				{inProgress.map((x) => (
					<DownloadLine key={x.id} download={x} />
				))}
			</View>
			{rows.map((x) => {
				switch (x.kind) {
					case "space":
						return <View key={x.key} className="h-5" />;
					case "show":
						return (
							<ShowHeader
								key={x.show.id}
								show={x.show}
								downloads={x.downloads}
							/>
						);
					case "season":
						return (
							<SectionLabel
								key={x.key}
								label={
									x.season
										? t("show.season", { number: x.season })
										: t("show.specials")
								}
							>
								<SubP className="text-xs">
									{summary(
										t("show.episodeCount", { count: x.downloads.length }),
										x.downloads,
									)}
								</SubP>
							</SectionLabel>
						);
					case "download":
						return <DownloadLine key={x.download.id} download={x.download} />;
					default:
						return exhaustiveCheck(x);
				}
			})}
		</ScrollView>
	);
};
