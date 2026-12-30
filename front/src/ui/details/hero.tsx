import AddCircle from "@material-symbols/svg-400/rounded/add_circle.svg";
import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import ThumbUp from "@material-symbols/svg-400/rounded/thumb_up.svg";
import VideoLibrary from "@material-symbols/svg-400/rounded/video_library-fill.svg";
import { useRouter } from "expo-router";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { type PressableProps, View } from "react-native";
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

export const HeroRequest = ({
	show,
	...props
}: { show: Movie | Serie } & Pick<
	ComponentProps<typeof Button<PressableProps>>,
	| "variant"
	| "className"
	| "textClassName"
	| "iconClassName"
	| "hasTVPreferredFocus"
	| "onFocus"
>) => {
	const { t } = useTranslation();
	const router = useRouter();
	const account = useAccount();
	const { items: seasons } = useInfiniteDLE({
		...SeasonHeader.query(show.slug),
		enabled: show.kind === "serie",
	});
	const missing = seasons
		.filter(
			(x) =>
				x.seasonNumber !== 0 && x.entriesCount > 0 && x.availableCount === 0,
		)
		.map((x) => x.seasonNumber);
	const { mutate, isPending } = useMutation((method: "POST" | "DELETE") => ({
		method,
		path: ["api", `${show.kind}s`, show.slug, "requests"],
		body: method === "POST" ? {} : undefined,
		params:
			method === "DELETE" && show.kind === "serie"
				? { seasons: missing }
				: undefined,
	}));

	if (
		!account?.claims.permissions.includes("requests.create") ||
		(show.kind === "movie" ? show.isAvailable : !missing.length)
	)
		return null;

	const requests = show.request?.items.filter(
		(x) => show.kind === "movie" || missing.includes(x.seasonNumber!),
	);
	const req = requests?.find((x) => x.mine) ?? requests?.[0];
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
			split={
				missing.length > 1 && {
					icon: ExpandMore,
					label: t("requests.pickSeasons"),
					onPress: () => router.push(`/series/${show.slug}/request`),
				}
			}
			{...(req?.mine &&
				req.status !== "denied" &&
				tooltip(t("requests.cancel")))}
			{...props}
		/>
	);
};

export const Hero = ({ data }: { data: Show }) => {
	const { t } = useTranslation();
	const account = useAccount();
	const canRequest = account?.claims.permissions.includes("requests.create");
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
								// numberOfLines clips the shadow to the text's box
								textClassName="text-[28px] leading-[1.1] max-md:text-center md:text-[32px] lg:text-[38px] xl:text-[46px] [text-shadow:0_1px_3px_rgba(0,0,0,.5)]"
							/>
						</View>
						<RatingInfo data={data} />
						<View className="mt-3.5 flex-row items-center gap-0.5 md:mt-11 md:gap-3 xl:mt-4">
							{show && !show.isAvailable && canRequest ? (
								<HeroRequest
									show={show}
									className="h-15.5 shadow-[0_6px_20px_rgba(107,0,184,.45)] max-md:h-11 max-md:flex-1"
									textClassName="text-base max-md:text-[15px]"
									iconClassName="mr-3 h-6 w-6 max-md:mr-2 max-md:h-5 max-md:w-5"
								/>
							) : (
								show &&
								(show.kind === "movie" || entry) && (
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
											(show.kind === "movie" ? show.videos : entry!.videos) ??
											[]
										}
										lastPlayed={entry?.progress?.videoId ?? null}
										completed={
											show.watchStatus?.status === "completed" &&
											!(show.kind === "serie" && show.nextEntry)
										}
										subtitle={
											data.kind === "collection" ? show.name : undefined
										}
									/>
								)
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
									className="h-12 min-w-12 bg-slate-900/10 px-3 md:px-4 xl:bg-slate-50/15 dark:bg-slate-50/15 highlighted:bg-gray-400/50"
									textClassName="font-medium text-slate-700 max-lg:hidden xl:text-white dark:text-slate-200 xl:dark:text-white"
									iconClassName="mx-0 lg:mr-2 fill-slate-600 xl:fill-white dark:fill-slate-200 xl:dark:fill-white"
								/>
							)}
							{data.kind === "serie" && data.isAvailable && (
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
