import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import Theaters from "@material-symbols/svg-400/rounded/theaters-fill.svg";
import VideoLibrary from "@material-symbols/svg-400/rounded/video_library-fill.svg";
import type { TFunction } from "i18next";
import { type ComponentProps, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { type PressableProps, ScrollView, View } from "react-native";
import Animated from "react-native-reanimated";
import { entryDisplayNumber } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import { ShowContext } from "~/components/items/context-menus";
import { WatchListInfo } from "~/components/items/watchlist-info";
import { Rating } from "~/components/rating";
import { useDLE } from "~/data";
import type { KImage, Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { Button, FocusGroup, Icon, Link, P, rem } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import {
	type HeroItem,
	HeroTitle,
	riseDescription,
	riseMeta,
	riseTagline,
	riseTitle,
	textOut,
} from "~/ui/home/hero-details";
import { useSetting } from "~/ui/settings/base";
import { fadeHeight, TvHero, useSetHero } from "~/ui/tv-hero";
import { cn, displayRuntime, getDisplayDate } from "~/utils";
import { Header } from "./header";

const metaLine = (show: Show, t: TFunction) =>
	[
		getDisplayDate(show)?.replace(" - ", " – "),
		show.kind === "movie" && displayRuntime(show.runtime),
		show.kind !== "collection" &&
			show.genres
				.slice(0, 3)
				.map((x) => t(`genres.${x}`))
				.join(", "),
	]
		.filter((x) => x)
		.join(" · ");

export type DetailsItem = HeroItem & {
	brand: { name: string; logo: KImage | null } | null;
	eyebrow?: string | null;
	chip?: string | null;
};

export const detailsHero = (
	show: Show,
	preferOriginal: PreferOriginal,
	t: TFunction,
): DetailsItem => {
	const images = showImages(show, preferOriginal);
	return {
		id: show.id,
		brand: { name: show.name, logo: images.logo },
		name: show.name,
		logo: images.logo,
		thumbnail: show.backdrop ?? images.thumbnail,
		subtitle: metaLine(show, t),
		tagline: null,
		description: show.description,
	};
};

const HeroChip = ({ text }: { text: string }) => (
	<View className="mb-2.5 flex-row items-center self-start rounded-full bg-slate-50/15 py-1 pr-3 pl-2">
		<Icon
			icon={VideoLibrary}
			className="mr-1.5 h-4 w-4 fill-slate-50 dark:fill-slate-50"
		/>
		<P
			numberOfLines={1}
			className="font-headers text-xs font-semibold tracking-widest text-slate-50 uppercase dark:text-slate-50"
		>
			{text}
		</P>
	</View>
);

const DetailsHeroItem = (item: DetailsItem) => (
	<>
		{item.brand && (
			<Animated.View
				entering={riseTitle}
				exiting={textOut}
				className="absolute top-12 left-10 h-18 w-75"
			>
				<HeroTitle
					name={item.brand.name}
					logo={item.brand.logo}
					logoClassName="absolute bottom-0 left-0 h-18 w-75"
					nameClassName="absolute inset-x-0 bottom-0"
					textClassName="text-3xl"
				/>
			</Animated.View>
		)}
		<Animated.View
			key={item.id}
			exiting={textOut}
			className={cn("absolute left-10 w-150", item.brand ? "top-34" : "top-12")}
		>
			{item.chip && (
				<Animated.View entering={riseTitle}>
					<HeroChip text={item.chip} />
				</Animated.View>
			)}
			{item.eyebrow && (
				<Animated.View entering={riseTitle}>
					<P className="font-headers text-xs font-semibold tracking-widest text-slate-300 uppercase dark:text-slate-300">
						{item.eyebrow}
					</P>
				</Animated.View>
			)}
			{item.name && (
				<Animated.View
					entering={riseTitle}
					className={item.brand ? "mt-1" : "h-26 justify-end"}
				>
					{item.brand ? (
						<P
							numberOfLines={1}
							className="font-headers text-3xl font-bold text-slate-50 dark:text-slate-50"
						>
							{item.name}
						</P>
					) : (
						<HeroTitle
							name={item.name}
							logo={item.logo}
							logoClassName="absolute bottom-0 left-0 h-26 w-95"
							nameClassName="absolute inset-x-0 bottom-0"
							textClassName="text-5xl"
						/>
					)}
				</Animated.View>
			)}
			{item.subtitle && (
				<Animated.View entering={riseMeta}>
					<P
						numberOfLines={1}
						className={cn(
							"font-headers text-lg font-semibold text-slate-100 dark:text-slate-100",
							!item.brand ? "mt-3.5" : item.name && "mt-1.5",
						)}
					>
						{item.subtitle}
					</P>
				</Animated.View>
			)}
			{item.tagline && (
				<Animated.View entering={riseTagline}>
					<P
						numberOfLines={1}
						className="mt-1.5 text-slate-300 italic dark:text-slate-300"
					>
						{item.tagline}
					</P>
				</Animated.View>
			)}
			<Animated.View entering={riseDescription}>
				<P
					numberOfLines={item.brand || item.chip ? 2 : 3}
					className="mt-2 text-xl text-slate-300 dark:text-slate-300"
				>
					{item.description}
				</P>
			</Animated.View>
		</Animated.View>
	</>
);

const Meta = ({ show }: { show: Show }) => {
	const { t } = useTranslation();
	return (
		<View className="mt-3.5 flex-row items-center">
			<P
				numberOfLines={1}
				className="shrink font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
			>
				{metaLine(show, t)}
				{Object.keys(show.rating).length > 0 && " · "}
			</P>
			{Object.keys(show.rating).length > 0 && (
				<Rating
					rating={show.rating}
					textClassName="font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
					iconClassName="h-4.5 w-4.5 fill-slate-100 dark:fill-slate-100"
				/>
			)}
		</View>
	);
};

const HeroButton = <AsProps = PressableProps>(
	props: ComponentProps<typeof Button<AsProps>>,
) => (
	<Button
		className="border-0 bg-slate-50/15 py-2 pr-5 pl-3 highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45"
		textClassName="text-slate-200 dark:text-slate-200"
		iconClassName="fill-slate-200 dark:fill-slate-200"
		{...props}
	/>
);

const DetailsHeader = ({
	show,
	item,
	playHref,
}: {
	show: Show;
	item: HeroItem;
	playHref: string | null;
}) => {
	const { t } = useTranslation();
	const setHero = useSetHero();
	const account = useAccount();
	const [selected, setSelected] = useState<EntrySelectEntry | null>(null);
	const onFocus = () => setHero(item, { header: true });

	const playShow = show.kind === "collection" ? (show.firstShow ?? null) : show;
	const entry =
		playShow?.kind === "serie"
			? (playShow.nextEntry ?? playShow.firstEntry)
			: null;
	const videos = playShow?.kind === "movie" ? playShow.videos : entry?.videos;
	const watchStatus = show.kind !== "collection" ? show.watchStatus : null;
	const playText = entry
		? t(watchStatus ? "show.continue" : "show.playEntry", {
				entry:
					entry.kind === "episode" ? entryDisplayNumber(entry) : entry.name,
			})
		: t("show.play");

	return (
		<View>
			{show.kind === "collection" && <HeroChip text={t("show.collection")} />}
			<HeroTitle
				key={item.id}
				name={item.name}
				logo={item.logo}
				logoClassName="absolute bottom-0 left-0 h-35 w-130"
				nameClassName="absolute inset-x-0 bottom-0"
				textClassName="text-6xl"
			/>
			<Meta show={show} />
			<P
				numberOfLines={2}
				className="mt-2 text-xl text-slate-300 dark:text-slate-300"
			>
				{item.description}
			</P>
			<FocusGroup autoFocus trapFocusRight className="mt-5 flex-row gap-3">
				{playHref && videos && videos.length > 1 && (
					<HeroButton
						onPress={() =>
							setSelected({
								displayNumber: entry ? entryDisplayNumber(entry) : "",
								name: entry?.name ?? show.name,
								videos,
							})
						}
						icon={PlayArrow}
						text={playText}
						hasTVPreferredFocus
						onFocus={onFocus}
					/>
				)}
				{playHref && !(videos && videos.length > 1) && (
					<HeroButton
						as={Link}
						href={playHref}
						icon={PlayArrow}
						text={playText}
						hasTVPreferredFocus
						onFocus={onFocus}
					/>
				)}
				{show.kind !== "collection" && show.trailerUrl && (
					<HeroButton
						as={Link}
						href={show.trailerUrl}
						icon={Theaters}
						text={t("show.trailer")}
						onFocus={onFocus}
					/>
				)}
				{show.kind !== "collection" && account && (
					<WatchListInfo
						id={show.id}
						kind={show.kind}
						slug={show.slug}
						status={watchStatus?.status ?? null}
						Trigger={HeroButton}
						text={t(`show.watchlistStatus.${watchStatus?.status ?? null}`)}
						onFocus={onFocus}
					/>
				)}
				{(account?.isAdmin ||
					(show.kind === "movie" && show.videos?.length === 1)) && (
					<ShowContext
						id={show.id}
						kind={show.kind}
						slug={show.slug}
						name={show.name}
						videoSlug={
							show.kind === "movie" && show.videos?.length === 1
								? show.videos[0].slug
								: null
						}
						status={watchStatus?.status ?? null}
						showWatchlist={false}
						horizontal
						onFocus={onFocus}
						className="bg-slate-50/15 p-2.5 highlighted:scale-105 highlighted:bg-accent highlighted:shadow-lg highlighted:shadow-black/45"
						iconClassName="fill-slate-200 dark:fill-slate-200"
					/>
				)}
			</FocusGroup>
			<EntrySelect entry={selected} onClose={() => setSelected(null)} />
		</View>
	);
};

export const DetailsRow = ({
	title,
	children,
}: {
	title?: string;
	children: ReactNode;
}) => (
	<View scrollSnapOffset={fadeHeight} className="pb-6">
		{title && (
			<P className="mb-1 ml-10 font-headers text-xl font-semibold text-slate-200 dark:text-slate-200">
				{title}
			</P>
		)}
		{children}
	</View>
);

export const TvDetails = ({
	kind,
	slug,
	children,
}: {
	kind: Show["kind"];
	slug: string;
	children: (show: Show) => ReactNode;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const { data } = useDLE(Header.query(kind, slug));
	const item = data ? detailsHero(data, preferOriginal, t) : null;

	return (
		<TvHero
			rail={false}
			Item={DetailsHeroItem}
			initial={item}
			headerClassName="h-130"
			header={
				data &&
				item && (
					<DetailsHeader show={data} item={item} playHref={data.playHref} />
				)
			}
		>
			<ScrollView
				focusable={false}
				snapToAlignment="item"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{
					paddingTop: fadeHeight,
					paddingBottom: rem(50),
				}}
				fadingEdgeLength={{ start: fadeHeight, end: 0 }}
				scrollAnimationDuration={380}
				scrollAnimationEasing={[0.25, 0.8, 0.25, 1]}
			>
				{data && children(data)}
			</ScrollView>
		</TvHero>
	);
};
