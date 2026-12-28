import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, View } from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import { ItemGrid, itemMap } from "~/components/items";
import { ItemWatchStatus } from "~/components/items/item-helpers";
import { WatchListInfo } from "~/components/items/watchlist-info";
import { Rating } from "~/components/rating";
import {
	OfflineBoundary,
	OfflineView,
	type QueryIdentifier,
	useInfiniteDLE,
} from "~/data";
import { Show } from "~/models";
import { showImages } from "~/models/utils/images";
import { Button, ImageBackground, Link, P, Poster } from "~/primitives";
import { WaveSection } from "~/ui/details/wave";
import { useSetting } from "~/ui/settings/base";
import { useSetHero } from "~/ui/tv-hero";
import { cn, getDisplayDate } from "~/utils";
import { CardRow } from "./card-row";
import { Header } from "./genre";
import { showHero } from "./hero-details";

export const RecommendedRow = ({ query }: { query: QueryIdentifier<Show> }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	return (
		<Header title={t("home.recommended")}>
			<CardRow
				extraData={preferOriginal}
				query={query}
				layout={{ ...ItemGrid.layout, layout: "horizontal" }}
				Render={({ item }) => (
					<ItemGrid
						{...itemMap(item, preferOriginal)}
						horizontal
						onFocus={() => setHero(showHero(item, preferOriginal, t))}
					/>
				)}
				Loader={() => <ItemGrid.Loader horizontal />}
			/>
		</Header>
	);
};

export const Recommended = () => {
	const { t } = useTranslation();

	if (Platform.isTV) return <RecommendedRow query={Recommended.query()} />;
	return (
		<WaveSection className="bg-card" waveClassName="fill-card">
			<Header
				title={t("home.recommended")}
				description={t("home.recommended-description")}
			/>
			<OfflineBoundary fallback={(retry) => <OfflineView retry={retry} />}>
				<RecommendedList />
			</OfflineBoundary>
		</WaveSection>
	);
};

const RecommendedCard = ({ show }: { show: Show }) => {
	const { t } = useTranslation();
	const router = useRouter();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const images = showImages(show, preferOriginal);
	const rated = Object.keys(show.rating ?? {}).length > 0;
	const next =
		show.kind === "serie" ? (show.nextEntry ?? show.firstEntry) : null;

	return (
		<Link
			href={show.href}
			className={cn(
				"group w-80 overflow-hidden rounded-2xl bg-elevated shadow-xl shadow-black/20 outline-0 lg:w-auto lg:flex-1",
				"ring-highlight transition-shadow duration-150 hover:ring-3 focus-visible:ring-3 has-focus-visible:ring-3",
			)}
		>
			<ImageBackground
				src={show.backdrop ?? images.thumbnail}
				quality="medium"
				alt=""
				className="aspect-video w-full"
			>
				{show.kind !== "collection" && (
					<ItemWatchStatus
						watchStatus={show.watchStatus?.status ?? null}
						availableCount={show.kind === "serie" ? show.availableCount : null}
						seenCount={
							show.kind === "serie" ? show.watchStatus?.seenCount : null
						}
					/>
				)}
			</ImageBackground>
			{/* the poster straddles the art's bottom edge, like the details page */}
			<View className="-mt-18 flex-row items-end gap-4 px-4.5 lg:-mt-24">
				<Poster
					src={images.poster}
					quality="low"
					alt=""
					className="w-28 shrink-0 rounded-[10px] shadow-lg ring-3 shadow-black/45 ring-elevated lg:w-34"
				/>
				<View className="min-w-0 flex-1 gap-1 pb-0.5">
					<P
						numberOfLines={2}
						className="text-lg leading-6 font-semibold text-slate-900 transition-colors dark:text-slate-50 not-tv:group-highlighted:text-link!"
					>
						{show.name}
					</P>
					<View className="flex-row items-center gap-x-2">
						{rated && (
							<Rating
								rating={show.rating}
								iconClassName="h-4 w-4 fill-amber-500 dark:fill-amber-500"
								textClassName="font-semibold text-[13px]"
								totalClassName="hidden"
							/>
						)}
						<P numberOfLines={1} className="shrink text-[13px]">
							{[
								rated && "",
								getDisplayDate(show),
								...show.genres.slice(0, 3).map((x) => t(`genres.${x}`)),
							]
								.filter((x) => x !== false && x !== null)
								.join(" · ")}
						</P>
					</View>
				</View>
			</View>
			<View className="flex-1 gap-2 px-4.5 pt-2.5 pb-4.5">
				<P numberOfLines={3} className="flex-1 text-sm leading-6">
					{show.description ?? t("show.noOverview")}
				</P>
				<View className="mt-1 flex-row items-center gap-2">
					{show.playHref && (
						<Button
							// a link would nest an <a> in the card's one
							onPress={(e) => {
								e.preventDefault();
								router.push(show.playHref!);
							}}
							icon={PlayArrow}
							text={
								next
									? `${t("show.play")} ${entryDisplayNumber(next)}`
									: t("show.play")
							}
							className="py-2 pr-4.5 pl-3.5"
							textClassName="text-sm font-semibold text-slate-50 dark:text-slate-50"
							iconClassName="fill-slate-50 dark:fill-slate-50"
						/>
					)}
					{show.kind !== "collection" && (
						<WatchListInfo
							id={show.id}
							kind={show.kind}
							slug={show.slug}
							status={show.watchStatus?.status ?? null}
							className="bg-slate-500/15"
						/>
					)}
				</View>
			</View>
		</Link>
	);
};

const RecommendedList = () => {
	const { items } = useInfiniteDLE(Recommended.query());

	return (
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			contentContainerClassName="gap-5 px-3 pt-1 pb-8 md:px-9 lg:w-full"
		>
			{items.map((x) => (
				<RecommendedCard key={x.id} show={x} />
			))}
		</ScrollView>
	);
};

Recommended.query = (): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "shows"],
	params: {
		sort: "random",
		limit: Platform.isTV ? 20 : 3,
		ignoreInCollection: true,
		with: ["firstEntry", "nextEntry"],
	},
});
