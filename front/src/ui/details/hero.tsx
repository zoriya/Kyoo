import AddCircle from "@material-symbols/svg-400/rounded/add_circle.svg";
import ThumbUp from "@material-symbols/svg-400/rounded/thumb_up.svg";
import VideoLibrary from "@material-symbols/svg-400/rounded/video_library-fill.svg";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import { ShowContext } from "~/components/items/context-menus";
import { WatchListInfo } from "~/components/items/watchlist-info";
import { Rating } from "~/components/rating";
import {
	Fetch,
	type QueryIdentifier,
	useInfiniteDLE,
	useMutation,
} from "~/data";
import { type Movie, type Serie, Show } from "~/models";
import { showImages } from "~/models/utils/images";
import {
	Button,
	CroppedText,
	Head,
	ImageBackground,
	Link,
	P,
	Poster,
	Skeleton,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { HeroChip, HeroTitle } from "~/ui/home/hero-details";
import { statusIcons } from "~/ui/requests";
import { useSetting } from "~/ui/settings/base";
import { cn, displayRuntime, getDisplayDate } from "~/utils";
import { PlayButton } from "./play-button";
import { SeasonHeader } from "./season";
import { HeroWave } from "./wave";

const RatingInfo = ({ data }: { data: Show }) => {
	const { t } = useTranslation();
	const rated = Object.keys(data.rating ?? {}).length > 0;
	const years = getDisplayDate(data);
	const extra =
		data.kind === "movie"
			? displayRuntime(data.runtime)
			: data.kind === "serie"
				? t("show.episodeCount", { count: data.availableCount })
				: null;

	return (
		<View
			className={cn(
				"flex-row flex-wrap items-center justify-center gap-x-2 max-md:mt-13",
				"md:absolute md:top-31.5 md:right-0 md:flex-col md:items-end md:gap-0.5",
				"xl:top-66.5 xl:gap-1",
			)}
		>
			{rated && (
				<Rating
					rating={data.rating!}
					className="gap-2"
					iconClassName="mr-0 h-4 w-4 fill-amber-500 md:h-5 md:w-5 xl:h-6 xl:w-6 dark:fill-amber-500"
					textClassName="font-headers text-[15px] font-bold text-slate-900 md:text-2xl xl:text-[28px] dark:text-white"
					totalClassName="font-sans text-[15px] font-medium text-slate-500 dark:text-slate-400"
				/>
			)}
			{rated && (years || extra) && (
				<P className="text-slate-400 md:hidden dark:text-slate-500">·</P>
			)}
			<P className="text-sm text-slate-600 md:text-[15px] dark:text-slate-300">
				{[years, extra].filter((x) => x).join(" · ")}
			</P>
		</View>
	);
};

const HeroRequest = ({
	show,
	...props
}: {
	show: Movie | Serie;
	className: string;
	textClassName: string;
	iconClassName: string;
}) => {
	const { t } = useTranslation();
	const account = useAccount();
	const { items: seasons } = useInfiniteDLE({
		...SeasonHeader.query(show.slug),
		enabled: show.kind === "serie",
	});
	const { mutate, isPending } = useMutation((method: "POST" | "DELETE") => ({
		method,
		path: ["api", `${show.kind}s`, show.slug, "requests"],
		body: method === "POST" ? {} : undefined,
		invalidate: { path: ["api", `${show.kind}s`, show.slug], nested: true },
	}));

	const missing = seasons.filter(
		(x) => x.seasonNumber !== 0 && x.entriesCount > 0 && x.availableCount === 0,
	);

	if (
		!account?.claims.permissions.includes("requests.create") ||
		(show.kind === "movie" ? show.isAvailable : !missing.length)
	)
		return null;

	if (missing.length > 1) {
		const status = show.request?.items.find((x) => x.mine)?.status;
		return (
			<Button
				as={Link}
				href={`/series/${show.slug}/request`}
				icon={status ? statusIcons[status] : AddCircle}
				text={status ? t("requests.requested") : t("requests.request")}
				{...props}
			/>
		);
	}
	const req = show.request?.items.find(
		(x) =>
			x.seasonNumber ===
			(show.kind === "movie" ? null : missing[0].seasonNumber),
	);
	return (
		<Button
			icon={req?.mine ? statusIcons[req.status] : req ? ThumbUp : AddCircle}
			text={
				req?.mine
					? t(`requests.status.${req.status}`)
					: req
						? t("requests.upvote")
						: t("requests.request")
			}
			disabled={isPending || req?.status === "denied"}
			onPress={() => mutate(req?.mine ? "DELETE" : "POST")}
			{...(req?.mine &&
				req.status !== "denied" &&
				tooltip(t("requests.cancel")))}
			{...props}
		/>
	);
};

export const Hero = ({ data }: { data: Show }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const images = showImages(data, preferOriginal);
	const show = data.kind === "collection" ? data.firstShow : data;
	const entry =
		show?.kind === "serie" ? (show.nextEntry ?? show.firstEntry) : null;

	return (
		<View>
			<Head
				title={data.name}
				description={data.description}
				image={(data.backdrop ?? images.thumbnail)?.high}
			/>
			<View className="absolute inset-x-0 top-0 h-90 overflow-hidden md:h-110 xl:h-150">
				<ImageBackground
					src={data.backdrop ?? images.thumbnail}
					quality="high"
					alt=""
					contentPosition={{ top: "35%", left: "55%" }}
					className="h-full w-full"
				>
					<View className="absolute inset-0 bg-linear-to-b from-dark/60 via-transparent via-20% to-dark/55" />
					{!images.logo && (
						<View className="absolute inset-0 bg-linear-to-tr from-dark/55 via-transparent via-50% to-transparent" />
					)}
				</ImageBackground>
			</View>
			<HeroWave />
			<View className="w-full max-w-7xl self-center px-4 pt-44 md:px-10 md:pt-60 xl:pt-62.5">
				<View className="flex-row gap-8 xl:gap-12">
					<Poster
						src={images.poster}
						quality="medium"
						alt=""
						className="mt-7.5 w-50 shrink-0 self-start rounded-[10px] max-md:hidden xl:mt-10 xl:w-65"
					/>
					<View className="min-w-0 flex-1">
						<View className="h-29 justify-end md:h-40 xl:h-43.5">
							{data.kind === "collection" && (
								<HeroChip
									icon={VideoLibrary}
									text={t("show.collection")}
									className="max-md:self-center"
								/>
							)}
							<HeroTitle
								name={data.name}
								logo={images.logo}
								logoClassName="absolute inset-x-0 bottom-0 h-24 md:right-auto md:h-32 md:w-60 lg:w-70 xl:h-30 xl:w-85"
								logoPosition={useBreakpointValue({
									xs: { bottom: 0, left: "50%" },
									md: { bottom: 0, left: 0 },
								})}
								nameClassName="absolute inset-x-0 bottom-0 max-w-155 md:mr-44 xl:mr-0"
								textClassName="text-[28px] leading-[1.1] max-md:text-center md:text-[32px] lg:text-[38px] xl:text-[46px] [text-shadow:0_2px_18px_rgba(0,0,0,.55)]"
							/>
						</View>
						<RatingInfo data={data} />
						<View className="mt-3.5 flex-row items-center gap-0.5 md:mt-11 md:gap-3 xl:mt-4">
							{show && (show.kind === "movie" || entry) && (
								<PlayButton
									name={(entry ?? show).name}
									displayNumber={entry ? entryDisplayNumber(entry) : null}
									percent={
										(show.kind === "movie"
											? show.watchStatus?.percent
											: entry!.progress?.percent) ?? 0
									}
									runtime={
										show.kind === "movie" ? show.runtime : entry!.runtime
									}
									href={show.kind === "movie" ? show.playHref : entry!.href}
									videos={
										(show.kind === "movie" ? show.videos : entry!.videos) ?? []
									}
									lastPlayed={entry?.progress?.videoId ?? null}
									completed={
										show.watchStatus?.status === "completed" &&
										!(show.kind === "serie" && show.nextEntry)
									}
									subtitle={data.kind === "collection" ? show.name : undefined}
								/>
							)}
							{data.kind !== "collection" && (
								<WatchListInfo
									id={data.id}
									kind={data.kind}
									slug={data.slug}
									status={data.watchStatus?.status ?? null}
									Trigger={Button}
									text={t(
										`show.watchlistStatus.${data.watchStatus?.status ?? "null"}`,
									)}
									className="h-12 min-w-12 bg-slate-900/10 px-3 outline-highlight md:px-4 xl:bg-slate-50/15 dark:bg-slate-50/15 highlighted:bg-gray-400/50 highlighted:ring-0 highlighted:outline-3"
									textClassName="font-medium text-slate-700 max-lg:hidden xl:text-white dark:text-slate-200 xl:dark:text-white"
									iconClassName="mx-0 lg:mr-2 fill-slate-600 xl:fill-white dark:fill-slate-200 xl:dark:fill-white"
								/>
							)}
							{data.kind !== "collection" && (
								<HeroRequest
									show={data}
									className="h-12 min-w-12 bg-slate-900/10 px-3 outline-highlight md:px-4 xl:bg-slate-50/15 dark:bg-slate-50/15 highlighted:bg-gray-400/50 highlighted:ring-0 highlighted:outline-3"
									textClassName="font-medium text-slate-700 max-lg:hidden xl:text-white dark:text-slate-200 xl:dark:text-white"
									iconClassName="mx-0 lg:mr-2 fill-slate-600 xl:fill-white dark:fill-slate-200 xl:dark:fill-white"
								/>
							)}
							<ShowContext
								id={data.id}
								kind={data.kind}
								slug={data.slug}
								name={data.name}
								showWatchlist={false}
								showDetails={false}
								iconClassName="fill-slate-600 xl:fill-white dark:fill-slate-200 xl:dark:fill-white"
								className="h-12 w-12 items-center justify-center rounded-full bg-slate-900/10 xl:bg-slate-50/15 dark:bg-slate-50/15"
								horizontal
							/>
						</View>
						<View className="mt-3 max-w-190 md:mt-1 xl:mt-16 xl:pr-56">
							<CroppedText
								numberOfLines={3}
								className="text-sm leading-6 text-slate-700 md:text-[15px] md:leading-6.5 dark:text-slate-300"
								labelClassName="text-sm font-semibold text-accent dark:text-purple-300"
							>
								{data.description ?? t("show.noOverview")}
							</CroppedText>
						</View>
					</View>
				</View>
			</View>
		</View>
	);
};

Hero.Loader = () => {
	return (
		<View>
			<View className="absolute inset-x-0 top-0 h-90 bg-slate-500/20 md:h-110 xl:h-150" />
			<HeroWave />
			<View className="w-full max-w-7xl self-center px-4 pt-44 md:px-10 md:pt-60 xl:pt-62.5">
				<View className="flex-row gap-8 xl:gap-12">
					<Poster.Loader className="mt-7.5 w-50 shrink-0 rounded-[10px] max-md:hidden xl:mt-10 xl:w-65" />
					<View className="min-w-0 flex-1">
						<View className="h-29 justify-end max-md:items-center md:h-40 xl:h-43.5">
							<Skeleton
								variant="custom"
								className="h-12 w-3/5 max-w-85 rounded-lg"
							/>
						</View>
						<View className="items-center max-md:mt-13 md:absolute md:top-31.5 md:right-0 md:items-end md:gap-1.5 xl:top-66.5">
							<Skeleton
								variant="custom"
								className="h-5 w-52 md:h-7 md:w-24 xl:h-8"
							/>
							<Skeleton variant="custom" className="h-4 w-40 max-md:hidden" />
						</View>
						<View className="mt-3.5 flex-row items-center gap-0.5 md:mt-11 md:gap-3 xl:mt-4">
							<Skeleton
								variant="custom"
								className="h-14.5 w-60 rounded-full max-md:h-11 max-md:flex-1"
							/>
							<Skeleton
								variant="custom"
								className="h-12 w-12 rounded-full lg:w-36"
							/>
							<Skeleton variant="custom" className="h-12 w-12 rounded-full" />
						</View>
						<View className="mt-3 max-w-190 md:mt-1 xl:mt-16 xl:pr-56">
							<Skeleton lines={3} />
						</View>
					</View>
				</View>
			</View>
		</View>
	);
};

export const Header = ({
	kind,
	slug,
}: {
	kind: "movie" | "serie" | "collection";
	slug: string;
}) => {
	return (
		<Fetch
			query={Header.query(kind, slug)}
			Render={(data) => <Hero data={data} />}
			Loader={() => <Hero.Loader />}
		/>
	);
};

Header.query = (
	kind: "serie" | "movie" | "collection",
	slug: string,
): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", `${kind}s`, slug],
	params: {
		with: [
			...(kind !== "collection" ? ["collection", "studios", "request"] : []),
			...(kind === "serie" ? ["firstEntry", "nextEntry"] : []),
			...(kind === "movie" ? ["videos"] : []),
			...(kind === "collection" ? ["firstShow"] : []),
		],
	},
});
