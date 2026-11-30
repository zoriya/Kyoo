import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import Theaters from "@material-symbols/svg-400/rounded/theaters-fill.svg";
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
import type { KImage, Movie, Serie, Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import {
	Button,
	Chip,
	capitalize,
	FocusGroup,
	Link,
	P,
	rem,
} from "~/primitives";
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
import { PartOf } from "./part-of";
import { CastRow } from "./tv-cast";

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
	brand: { name: string; logo: KImage | null };
	eyebrow?: string | null;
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

// the hero of rows that aren't about an item (cast, about...): only the
// page's metadata and description under its logo
const compactHero = (
	show: Show,
	preferOriginal: PreferOriginal,
	t: TFunction,
): DetailsItem => ({
	...detailsHero(show, preferOriginal, t),
	id: `${show.id}-compact`,
	name: "",
	logo: null,
});

const DetailsHeroItem = (item: DetailsItem) => (
	<>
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
		<Animated.View
			key={item.id}
			exiting={textOut}
			className="absolute top-34 left-10 w-150"
		>
			{item.eyebrow && (
				<Animated.View entering={riseTitle}>
					<P className="font-headers text-xs font-semibold tracking-widest text-slate-300 uppercase dark:text-slate-300">
						{item.eyebrow}
					</P>
				</Animated.View>
			)}
			{item.name && (
				<Animated.View entering={riseTitle} className="mt-1">
					<P
						numberOfLines={1}
						className="font-headers text-3xl font-bold text-slate-50 dark:text-slate-50"
					>
						{item.name}
					</P>
				</Animated.View>
			)}
			{item.subtitle && (
				<Animated.View entering={riseMeta}>
					<P
						numberOfLines={1}
						className={cn(
							"font-headers text-lg font-semibold text-slate-100 dark:text-slate-100",
							item.name && "mt-1.5",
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
					numberOfLines={2}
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

	const entry =
		show.kind === "serie" ? (show.nextEntry ?? show.firstEntry) : null;
	const videos =
		show.kind === "movie"
			? show.videos
			: show.kind === "serie" && entry?.videos;
	const watchStatus = show.kind !== "collection" ? show.watchStatus : null;
	const playText = entry
		? t(watchStatus ? "show.continue" : "show.playEntry", {
				entry:
					entry.kind === "episode" ? entryDisplayNumber(entry) : entry.name,
			})
		: t("show.play");

	return (
		<View>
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
					<DetailsHeader
						show={data}
						item={item}
						playHref={data.kind !== "collection" ? data.playHref : null}
					/>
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

export const CastSection = ({
	kind,
	show,
}: {
	kind: "serie" | "movie";
	show: Show;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	return (
		<DetailsRow title={t("show.cast")}>
			<CastRow
				kind={kind}
				slug={show.slug}
				onFocus={() => setHero(compactHero(show, preferOriginal, t))}
			/>
		</DetailsRow>
	);
};

export const AboutSection = ({ show }: { show: Show }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	const lines: [string, string[] | false | undefined][] = [
		[
			t("show.studios"),
			show.kind !== "collection" && show.studios?.map((x) => x.name),
		],
		[t("show.tags"), show.tags.map((x) => capitalize(x))],
	];

	return (
		<DetailsRow title={t("show.about")}>
			<View className="mx-10 gap-5">
				{show.genres.length > 0 && (
					<View className="flex-row flex-wrap gap-2.5">
						{show.genres.map((genre) => (
							<Chip
								key={genre}
								label={t(`genres.${genre}`)}
								href={`/browse?filter=genres has ${genre.toLowerCase()}`}
								outline
								onFocus={() => setHero(compactHero(show, preferOriginal, t))}
								className="border-slate-50/25 highlighted:scale-105 highlighted:border-accent"
							/>
						))}
					</View>
				)}
				<View className="max-w-225 gap-2">
					{lines.map(
						([title, values]) =>
							values &&
							values.length > 0 && (
								<View key={title} className="flex-row">
									<P className="w-24 font-headers font-semibold text-slate-400 dark:text-slate-400">
										{title}
									</P>
									<P className="flex-1 text-slate-300 dark:text-slate-300">
										{values.join(" · ")}
									</P>
								</View>
							),
					)}
				</View>
			</View>
		</DetailsRow>
	);
};

export const PartOfSection = ({ show }: { show: Movie | Serie }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	if (!show.collection) return null;
	const images = showImages(show.collection, preferOriginal);

	return (
		<DetailsRow title={t("show.partOfTitle")}>
			<PartOf
				name={show.collection.name}
				description={show.collection.description}
				banner={images.banner ?? show.collection.backdrop ?? images.thumbnail}
				href={show.collection.href}
				className="mx-10 h-50 w-155 flex-none highlighted:scale-105"
			/>
		</DetailsRow>
	);
};
