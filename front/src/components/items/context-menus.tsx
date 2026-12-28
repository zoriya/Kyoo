import { Invalidate } from "@data-client/rest";
import Refresh from "@material-symbols/svg-400/rounded/autorenew.svg";
import Check from "@material-symbols/svg-400/rounded/check.svg";
import Delete from "@material-symbols/svg-400/rounded/delete.svg";
import Download from "@material-symbols/svg-400/rounded/download.svg";
import Info from "@material-symbols/svg-400/rounded/info.svg";
import MoreHoriz from "@material-symbols/svg-400/rounded/more_horiz.svg";
import MoreVert from "@material-symbols/svg-400/rounded/more_vert.svg";
import MovieInfo from "@material-symbols/svg-400/rounded/movie_info.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow.svg";
import Search from "@material-symbols/svg-400/rounded/search-fill.svg";
import VideoLibrary from "@material-symbols/svg-400/rounded/video_library-fill.svg";
import { useRouter } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Platform, type PressableProps, View } from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import { Rating } from "~/components/rating";
import { useDLE, useMutation } from "~/data";
import { Entry, type KImage, Show, WatchStatusV } from "~/models";
import { showImages } from "~/models/utils/images";
import {
	IconButton,
	Image,
	Menu,
	Poster,
	Skeleton,
	SubP,
	tooltip,
	useAlert,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { Header } from "~/ui/details/hero";
import { useDownloadAction } from "~/ui/downloads/button";
import { canDownload } from "~/ui/downloads/download";
import { useSetting } from "~/ui/settings/base";
import { cn, getDisplayDate } from "~/utils";
import { useWatchStatus, watchListIcon } from "./watchlist-info";

export const EntryContext = ({
	id,
	kind,
	slug,
	serieSlug,
	videoSlug,
	name,
	subtitle,
	thumbnail,
	href,
	watchedPercent,
	onSelectVideos,
	className,
	...props
}: {
	id: string;
	kind: "movie" | "episode" | "special";
	serieSlug: string | null;
	slug: string;
	videoSlug: string | null;
	name: string;
	subtitle: string | null;
	thumbnail: KImage | null;
	href: string | null;
	watchedPercent: number;
	onSelectVideos?: (download?: boolean) => void;
	className?: string;
} & Partial<ComponentProps<typeof Menu>> &
	Partial<ComponentProps<typeof IconButton>>) => {
	const account = useAccount();
	const { t } = useTranslation();
	const downloadAction = useDownloadAction(videoSlug ? [videoSlug] : []);

	const markAsSeenMutation = useMutation(() => ({
		method: "POST",
		path: ["api", "profiles", "me", "history"],
		body: [
			{
				percent: 100,
				entry: slug,
				videoId: null,
				time: 0,
				playedDate: null,
				external: true,
			},
		],
		optimisticSchema: Entry,
		optimistic: () => ({
			id,
			kind,
			progress: {
				percent: 100,
				time: 0,
				playedDate: new Date(),
				videoId: null,
			},
		}),
	}));

	return (
		<Menu
			Trigger={IconButton}
			icon={MoreVert}
			className={cn("not:web:hidden", className)}
			{...tooltip(t("misc.more"))}
			{...(props as any)}
		>
			{() => (
				<>
					<Menu.Header
						title={name}
						image={
							<Image
								src={thumbnail}
								quality="low"
								className="aspect-video w-28"
							/>
						}
					>
						{subtitle && (
							<SubP numberOfLines={2} className="mt-1 text-base">
								{subtitle}
							</SubP>
						)}
					</Menu.Header>
					{href && (
						<Menu.Item
							label={t(
								watchedPercent > 0 && watchedPercent < 100
									? "show.continue"
									: "show.playEntry",
								{ entry: name },
							)}
							icon={PlayArrow}
							href={href}
						/>
					)}
					{account && watchedPercent < 100 && (
						<Menu.Item
							label={t("show.watchlistMark.completed")}
							icon={Check}
							onSelect={() => markAsSeenMutation.mutate()}
						/>
					)}
					{videoSlug && (
						<>
							{Platform.OS === "web" ? (
								<Menu.Item
									label={t("home.episodeMore.download")}
									icon={Download}
									href={`/api/videos/${videoSlug}/direct`}
									download
								/>
							) : (
								canDownload && (
									<Menu.Item
										label={downloadAction.label}
										icon={downloadAction.icon}
										onSelect={downloadAction.onPress}
									/>
								)
							)}
							<Menu.Item
								label={t("home.episodeMore.mediainfo")}
								icon={MovieInfo}
								href={`/info/${videoSlug}`}
							/>
						</>
					)}
					{!videoSlug &&
						onSelectVideos &&
						(Platform.OS === "web" || canDownload) && (
							<Menu.Item
								label={t("home.episodeMore.download")}
								icon={Download}
								onSelect={() => onSelectVideos(true)}
							/>
						)}
					{serieSlug && (
						<Menu.Item
							label={t("home.episodeMore.goToShow")}
							icon={Info}
							href={`/${kind === "movie" ? "movies" : "series"}/${serieSlug}`}
						/>
					)}
				</>
			)}
		</Menu>
	);
};

export const ShowContext = ({
	id,
	kind,
	slug,
	name,
	showWatchlist = true,
	showDetails = true,
	className,
	horizontal = false,
	...props
}: {
	id: string;
	kind: "movie" | "serie" | "collection";
	slug: string;
	name: string;
	showWatchlist?: boolean;
	showDetails?: boolean;
	className?: string;
	horizontal?: boolean;
} & Partial<ComponentProps<typeof Menu>> &
	Partial<ComponentProps<typeof IconButton<PressableProps>>>) => {
	const { t } = useTranslation();

	return (
		<Menu
			Trigger={IconButton}
			icon={horizontal ? MoreHoriz : MoreVert}
			className={cn("not:web:hidden", className)}
			{...tooltip(t("misc.more"))}
			{...(props as any)}
		>
			{() => (
				<ShowMenu
					id={id}
					kind={kind}
					slug={slug}
					name={name}
					showWatchlist={showWatchlist}
					showDetails={showDetails}
				/>
			)}
		</Menu>
	);
};

export const ShowMenu = ({
	id,
	kind,
	slug,
	name,
	showWatchlist,
	showDetails,
	children,
}: {
	id: string;
	kind: "movie" | "serie" | "collection";
	slug: string;
	name: string;
	showWatchlist: boolean;
	showDetails: boolean;
	// extra items, before the admin ones
	children?: ReactNode;
}) => {
	const account = useAccount();
	const router = useRouter();
	const { t } = useTranslation();
	const alert = useAlert();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const { data, loading } = useDLE(Header.query(kind, slug), {
		returnError: true,
	});

	const mutation = useWatchStatus({ id, kind, slug });
	const downloadAction = useDownloadAction(
		data?.kind === "movie" && data.videos?.length === 1
			? [data.videos[0].slug]
			: [],
	);

	const metadataRefreshMutation = useMutation(() => ({
		method: "POST",
		path: ["scanner", `${kind}s`, slug, "refresh"],
	}));

	const deleteMutation = useMutation(() => ({
		method: "DELETE",
		path: ["api", `${kind}s`, slug],
		optimisticSchema: new Invalidate(Show.schema[kind]),
		optimistic: () => ({ id }),
	}));

	const playShow = data?.kind === "collection" ? data.firstShow : data;
	const playEntry =
		playShow?.kind === "serie"
			? (playShow.nextEntry ?? playShow.firstEntry)
			: null;

	return (
		<>
			<Menu.Header
				title={name}
				image={
					data ? (
						<Poster
							src={showImages(data, preferOriginal).poster}
							quality="low"
							className="w-16"
						/>
					) : (
						<Poster.Loader className="w-16" />
					)
				}
			>
				{data ? (
					<View className="mt-1 flex-row items-center">
						<SubP numberOfLines={1} className="text-base">
							{getDisplayDate(data)}
							{Object.keys(data.rating).length > 0 && " · "}
						</SubP>
						{Object.keys(data.rating).length > 0 && (
							<Rating
								rating={data.rating}
								textClassName="text-base font-light opacity-80"
								iconClassName="h-4 w-4"
							/>
						)}
					</View>
				) : (
					loading && <Skeleton className="w-3/5" />
				)}
			</Menu.Header>
			{(loading || data?.playHref) && (
				<Menu.Item
					label={
						data
							? t(
									playShow?.watchStatus?.status.endsWith("watching")
										? "show.continue"
										: "show.playEntry",
									{
										entry: [
											data.kind !== "serie" && playShow?.name,
											playEntry && entryDisplayNumber(playEntry),
										]
											.filter((x) => x)
											.join(" "),
									},
								)
							: t("show.play")
					}
					icon={PlayArrow}
					disabled={!data?.playHref}
					href={data?.playHref ?? ""}
				/>
			)}
			{showWatchlist &&
				kind !== "collection" &&
				data?.kind !== "collection" && (
					<>
						{account && !data?.watchStatus && (
							<Menu.Item
								label={t("show.watchlistMark.planned")}
								icon={watchListIcon(null)}
								disabled={!data}
								onSelect={() => mutation.mutate("planned")}
							/>
						)}
						<Menu.Sub
							label={
								account ? t("show.watchlistEdit") : t("show.watchlistLogin")
							}
							disabled={!account}
							icon={watchListIcon(data?.watchStatus?.status ?? null)}
						>
							{Object.values(WatchStatusV).map((x) => (
								<Menu.Item
									key={x}
									label={t(
										`show.watchlistMark.${x.toLowerCase() as Lowercase<WatchStatusV>}`,
									)}
									onSelect={() => mutation.mutate(x)}
									selected={x === data?.watchStatus?.status}
								/>
							))}
							{data?.watchStatus && (
								<Menu.Item
									label={t("show.watchlistMark.null")}
									onSelect={() => mutation.mutate(null)}
								/>
							)}
						</Menu.Sub>
					</>
				)}
			{data?.kind === "movie" && data.videos?.length === 1 && (
				<>
					{Platform.OS === "web" ? (
						<Menu.Item
							label={t("home.episodeMore.download")}
							icon={Download}
							href={`/api/videos/${data.videos[0].slug}/direct`}
							download
						/>
					) : (
						canDownload && (
							<Menu.Item
								label={downloadAction.label}
								icon={downloadAction.icon}
								onSelect={downloadAction.onPress}
							/>
						)
					)}
					<Menu.Item
						label={t("home.episodeMore.mediainfo")}
						icon={MovieInfo}
						href={`/info/${data.videos[0].slug}`}
					/>
				</>
			)}
			{showDetails && (
				<Menu.Item
					label={t("show.details")}
					icon={Info}
					href={`/${kind}s/${slug}`}
				/>
			)}
			{children}
			{account?.isAdmin === true && (
				<Menu.Hidden label={t("navbar.admin")}>
					{!Platform.isTV && (
						<Menu.Item
							label={t("show.videos-map")}
							icon={VideoLibrary}
							href={`/${kind === "movie" ? "movies" : "series"}/${slug}/videos`}
						/>
					)}
					{!Platform.isTV && kind !== "collection" && (
						<Menu.Item
							label={t("show.remap")}
							icon={Search}
							href={`/${kind}s/${slug}/remap?q=${name}`}
						/>
					)}
					{kind !== "collection" && (
						<Menu.Item
							label={t("home.refreshMetadata")}
							icon={Refresh}
							onSelect={() => metadataRefreshMutation.mutate()}
						/>
					)}
					<Menu.Item
						label={t("misc.delete")}
						icon={Delete}
						onSelect={() => {
							alert({
								title: t("misc.delete-name", { name }),
								message: t("login.delete-confirmation"),
								buttons: [
									{ text: t("misc.cancel"), style: "cancel" },
									{
										text: t("misc.delete"),
										style: "destructive",
										onPress: async () => {
											await deleteMutation.mutate();
											router.back();
										},
									},
								],
							});
						}}
					/>
				</Menu.Hidden>
			)}
		</>
	);
};
