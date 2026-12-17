import Info from "@material-symbols/svg-400/rounded/info.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import Shuffle from "@material-symbols/svg-400/rounded/shuffle.svg";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import { WatchListInfo } from "~/components/items/watchlist-info";
import { Rating } from "~/components/rating";
import type { QueryIdentifier } from "~/data";
import { Show } from "~/models";
import { Button, Icon, ImageBackground, Link, P, Skeleton } from "~/primitives";
import { SvgWave } from "~/ui/details/wave";
import { useSetHero } from "~/ui/tv-hero";
import { getDisplayDate } from "~/utils";
import { useHeroHeight } from "../hero";
import { type HeroItem, HeroTitle } from "./hero-details";

const SpotlightBadge = () => {
	const { t } = useTranslation();
	return (
		<View className="mb-2.5 flex-row items-center self-start rounded-full bg-slate-50/15 py-1 pr-3 pl-2">
			<Icon
				icon={Shuffle}
				className="mr-1.5 h-4 w-4 fill-slate-50 dark:fill-slate-50"
			/>
			<P className="font-headers text-xs font-semibold tracking-widest text-slate-50 uppercase dark:text-slate-50">
				{t("home.spotlight")}
			</P>
		</View>
	);
};

// the art with the details page's wave, its text over it
const Backdrop = ({ src }: { src: HeroItem["thumbnail"] }) => {
	const height = useHeroHeight();
	return (
		<ImageBackground
			src={src}
			alt=""
			quality="high"
			className="w-full"
			style={{ height }}
		>
			<View className="absolute inset-0 bg-linear-to-t from-dark/95 via-dark/30 via-55% to-dark/60 sm:bg-linear-to-tr sm:from-dark/90 sm:via-dark/50 sm:via-40% sm:to-transparent" />
			<View
				className="absolute inset-x-0 -bottom-px h-10 sm:h-16 md:h-25"
				style={{ transform: [{ scaleX: -1 }] }}
			>
				<SvgWave className="fill-background" />
			</View>
		</ImageBackground>
	);
};

export const Spotlight = ({ item, show }: { item: HeroItem; show: Show }) => {
	const { t } = useTranslation();
	const setHero = useSetHero();
	const playHref = show.playHref;
	const rated = Object.keys(show.rating ?? {}).length > 0;
	const next =
		show.kind === "serie" ? (show.nextEntry ?? show.firstEntry) : null;

	const content = (
		<View className="absolute bottom-12 w-full px-4 sm:bottom-20 sm:w-3/5 sm:px-9 md:bottom-28 tv:static tv:m-0 tv:w-full tv:px-0">
			<SpotlightBadge />
			<HeroTitle
				key={item.id}
				name={item.name}
				logo={item.logo}
				logoClassName="absolute bottom-0 left-0 h-20 w-70 sm:h-26 sm:w-95 tv:h-35 tv:w-130"
				nameClassName="absolute inset-x-0 bottom-0"
				textClassName="text-3xl text-slate-50 sm:text-5xl tv:text-6xl dark:text-slate-50"
			/>
			{Platform.isTV ? (
				item.subtitle && (
					<P
						numberOfLines={1}
						className="mt-3.5 font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
					>
						{item.subtitle}
					</P>
				)
			) : (
				<View className="mt-3.5 flex-row items-center gap-x-2">
					{rated && (
						<Rating
							rating={show.rating}
							iconClassName="h-4 w-4 fill-amber-500 dark:fill-amber-500"
							textClassName="text-[15px] font-semibold text-slate-50 dark:text-slate-50"
							totalClassName="hidden"
						/>
					)}
					<P
						numberOfLines={1}
						className="shrink text-[15px] text-slate-50 dark:text-slate-50"
					>
						{[
							rated && "",
							getDisplayDate(show),
							...show.genres.slice(0, 3).map((x) => t(`genres.${x}`)),
						]
							.filter((x) => x !== false && x !== null)
							.join(" · ")}
					</P>
				</View>
			)}
			<View className="max-sm:hidden">
				<P
					numberOfLines={3}
					className="mt-2 leading-6 text-slate-300 dark:text-slate-300 tv:text-xl"
				>
					{item.description}
				</P>
			</View>
			<View className="mt-5 flex-row gap-3">
				{playHref && (
					<Button
						as={Link}
						href={playHref}
						icon={PlayArrow}
						text={
							next
								? `${t("show.play")} ${entryDisplayNumber(next)}`
								: t("show.play")
						}
						className="border-0 bg-slate-50/15 py-2.5 pr-5 pl-4 max-sm:flex-1 not-tv:bg-accent highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45"
						textClassName="text-slate-200 dark:text-slate-200 font-semibold"
						iconClassName="fill-slate-200 dark:fill-slate-200"
						hasTVPreferredFocus
						onFocus={() => setHero(item, { header: true })}
					/>
				)}
				<Button
					as={Link}
					href={show.href}
					icon={Info}
					text={t("home.info")}
					className="border-0 bg-slate-50/15 py-2.5 pr-5 pl-4 max-sm:w-11 max-sm:px-0 dark:bg-slate-50/15 highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45"
					textClassName="text-slate-50 max-sm:hidden dark:text-slate-50"
					iconClassName="max-sm:mr-0 fill-slate-50 dark:fill-slate-50"
					hasTVPreferredFocus={!playHref}
					onFocus={() => setHero(item, { header: true })}
				/>
				{show.kind !== "collection" && !Platform.isTV && (
					<WatchListInfo
						id={show.id}
						kind={show.kind}
						slug={show.slug}
						status={show.watchStatus?.status ?? null}
						className="h-11 w-11 items-center justify-center bg-slate-50/15 dark:bg-slate-50/15"
						iconClassName="fill-slate-50 dark:fill-slate-50"
					/>
				)}
			</View>
		</View>
	);

	if (Platform.isTV) return content;
	return (
		<View>
			<Backdrop src={item.thumbnail} />
			{content}
		</View>
	);
};

Spotlight.Loader = () => {
	return (
		<View>
			<Backdrop src={null} />
			<View className="absolute bottom-12 w-full px-4 sm:bottom-20 sm:w-3/5 sm:px-9 md:bottom-28">
				<SpotlightBadge />
				<Skeleton className="h-10 w-2/5" />
				<Skeleton className="mt-3.5 w-1/3" />
				<Skeleton lines={2} className="mt-2 max-sm:hidden" />
				<View className="mt-5 flex-row gap-3">
					<Skeleton variant="custom" className="h-11 w-36 rounded-full" />
					<Skeleton variant="custom" className="h-11 w-32 rounded-full" />
				</View>
			</View>
		</View>
	);
};

Spotlight.query = (): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", "shows", "random"],
	params: {
		with: ["firstEntry", "nextEntry", "firstShow"],
	},
});
