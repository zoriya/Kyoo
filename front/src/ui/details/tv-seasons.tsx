import type { TFunction } from "i18next";
import { createContext, Suspense, useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ScrollView,
	useWindowDimensions,
	View,
	type ViewInstance,
} from "react-native";
import Animated from "react-native-reanimated";
import { EntryBox, entryDisplayNumber, entryMap } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import { ItemGrid } from "~/components/items";
import { InfiniteView, useInfiniteFetch } from "~/data";
import type { Entry, Season, Serie } from "~/models";
import {
	Button,
	FocusGroup,
	P,
	rem,
	Skeleton,
	useBreakpointMap,
} from "~/primitives";
import { useSetting } from "~/ui/settings/base";
import { useSetHero } from "~/ui/tv-hero";
import { cn, displayRuntime } from "~/utils";
import { EntryList, SeasonHeader } from "./season";
import { type DetailsItem, detailsHero } from "./tv";

const cardWidth = rem(72);
const markerWidth = rem(34);

const seasonHero = (
	season: Season,
	show: DetailsItem,
	t: TFunction,
): DetailsItem => {
	const label = t("show.season", { number: season.seasonNumber });
	return {
		id: `season-${season.id}`,
		brand: show.brand,
		name: season.name ?? label,
		logo: null,
		thumbnail: show.thumbnail,
		eyebrow: season.name && season.name !== label ? label : null,
		subtitle: [
			t("show.episodeCount", { count: season.entriesCount }),
			season.startAir?.getFullYear(),
		]
			.filter((x) => x)
			.join(" · "),
		tagline: null,
		description: season.description,
	};
};

export const entryDetailsHero = (
	entry: Entry,
	show: DetailsItem,
	t: TFunction,
): DetailsItem => {
	return {
		id: entry.id,
		brand: show.brand,
		name: entry.name ?? t("show.episodeNoMetadata"),
		logo: null,
		thumbnail: show.thumbnail,
		eyebrow:
			entry.kind === "movie"
				? t("show.badge.movie")
				: entryDisplayNumber(entry),
		subtitle: [
			displayRuntime(entry.runtime),
			entry.airDate?.toLocaleDateString(undefined, { dateStyle: "medium" }),
		]
			.filter((x) => x)
			.join(" · "),
		tagline: null,
		description: entry.description,
	};
};

// hide markers of previous seasons (so it doesn't peak when s2e1 is focused)
const SelectedSeason = createContext<number | undefined>(undefined);

const SeasonMarker = ({ season, width }: { season: Season; width: number }) => {
	const selected = useContext(SelectedSeason);
	const hidden = selected !== undefined && season.seasonNumber <= selected;
	const { t } = useTranslation();
	return (
		<Animated.View
			style={{
				width,
				opacity: hidden ? 0 : 1,
				transitionProperty: "opacity",
				transitionDuration: "200ms",
			}}
		>
			<View className="ml-4 h-40.5 justify-center rounded-lg border border-slate-50/25 px-4">
				<P className="font-headers font-semibold text-slate-200 dark:text-slate-200">
					{t("show.season", { number: season.seasonNumber })}
				</P>
				<P className="text-sm text-slate-400 dark:text-slate-400">
					{season.entriesCount}
				</P>
			</View>
		</Animated.View>
	);
};

const EntriesRow = ({
	serie,
	initialRef,
	onEntryFocus,
}: {
	serie: Serie;
	initialRef: (v: ViewInstance | null) => void;
	onEntryFocus: (
		entry: Entry,
		view: ViewInstance | null,
		season: number | undefined,
	) => void;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const source = useInfiniteFetch(EntryList.query(serie.slug, 0, undefined));

	const { gap } = useBreakpointMap(ItemGrid.layout);
	const { width } = useWindowDimensions();
	const pinned = gap + rem(8);
	// a season too short to fill the row has a wider marker after it
	const widthOf = (i: number) => {
		const previous = source.items.findLastIndex(
			(x, j) => j < i && x.kind === "season",
		);
		const cards = i - previous - 1;
		if (!i) return markerWidth;
		return Math.max(
			markerWidth,
			width - gap - pinned - cards * (cardWidth + gap),
		);
	};
	// a focused card is pinned to the left, but the last ones of a season stop
	// once the next season's marker reaches the right of the row
	const snapOf = (i: number) => {
		const marker = source.items.findIndex(
			(x, j) => j > i && x.kind === "season",
		);
		if (marker === -1 && source.hasNextPage) return pinned;
		const remaining = (marker === -1 ? source.items.length : marker) - i;
		const span =
			remaining * cardWidth +
			(remaining - 1) * gap +
			(marker === -1 ? 0 : gap + widthOf(marker));
		// a last season too short to fill the row starts on the left too
		const first = source.items.findLastIndex(
			(x, j) => j < i && x.kind === "season",
		);
		return Math.max(
			pinned,
			Math.min(
				width - gap - span,
				pinned + (i - first - 1) * (cardWidth + gap),
			),
		);
	};

	const initial = serie.nextEntry ?? serie.firstEntry;
	const next = initial
		? source.items.findIndex((x) => x.id === initial.id)
		: -1;
	const [picking, setPicking] = useState<EntrySelectEntry | null>(null);

	return (
		<>
			<InfiniteView
				rememberFocus={false}
				source={source}
				layout={{ ...ItemGrid.layout, size: cardWidth, layout: "horizontal" }}
				initialScrollIndex={
					next > 0 ? { index: next, viewOffset: snapOf(next) } : undefined
				}
				snapToAlignment="item"
				scrollAnimationDuration={300}
				// room to pin a short last season to the left
				contentContainerStyle={{ paddingLeft: pinned, paddingRight: width }}
				getFixedItemSize={(item: Entry | Season | 0, i) =>
					item && item.kind === "season" ? widthOf(i) : cardWidth
				}
				// render the cards a season change scrolls through, not only the ones on
				// screen when it starts
				drawDistance={cardWidth * 6}
				Render={({ item, index: i }) => (
					<View scrollSnapOffset={snapOf(i)} className="py-3">
						{item.kind === "season" ? (
							<SeasonMarker season={item} width={widthOf(i)} />
						) : (
							<EntryBox
								{...entryMap(item, preferOriginal)}
								ref={item.id === initial?.id ? initialRef : undefined}
								name={
									item.kind === "movie"
										? item.name
										: `${entryDisplayNumber(item)} · ${item.name ?? t("show.episodeNoMetadata")}`
								}
								description={[
									displayRuntime(item.runtime),
									item.kind === "movie" && item.airDate?.getFullYear(),
								]
									.filter((x) => x)
									.join(" · ")}
								onFocus={(e) => {
									const marker = source.items
										.slice(0, i)
										.findLast((x) => x.kind === "season");
									onEntryFocus(
										item,
										e.currentTarget as ViewInstance,
										marker?.kind === "season" ? marker.seasonNumber : undefined,
									);
								}}
								onSelectVideos={(download) =>
									setPicking({
										displayNumber: "",
										name: item.name,
										videos: item.videos!,
										download,
									})
								}
							/>
						)}
					</View>
				)}
				Loader={() => (
					<View scrollSnapOffset={pinned} className="py-3">
						<EntryBox.Loader />
					</View>
				)}
			/>
			<EntrySelect entry={picking} onClose={() => setPicking(null)} />
		</>
	);
};

const RowLoader = () => (
	<View className="flex-row gap-4 py-3" style={{ paddingLeft: rem(10) }}>
		{[...Array(4)].map((_, i) => (
			<EntryBox.Loader key={i} />
		))}
	</View>
);

const SeasonTabs = ({
	slug,
	selected,
	onFocus,
}: {
	slug: string;
	selected: number | undefined;
	onFocus: (season: Season) => void;
}) => {
	const { t } = useTranslation();
	const [selectedTab, setSelectedTab] = useState<ViewInstance | null>(null);
	const { items } = useInfiniteFetch(SeasonHeader.query(slug));
	const seasons = items.filter((x) => x.entriesCount > 0);
	if (seasons.length <= 1) return null;

	return (
		<FocusGroup
			destinations={selectedTab ? [selectedTab] : []}
			trapFocusLeft
			trapFocusRight
		>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerClassName="gap-2 px-10"
			>
				{seasons.map((x) => (
					<Button
						key={x.id}
						ref={x.seasonNumber === selected ? setSelectedTab : undefined}
						text={t("show.season", { number: x.seasonNumber })}
						right={
							<P
								className={cn(
									"ml-2 text-sm text-slate-400 dark:text-slate-400",
									x.seasonNumber === selected &&
										"text-slate-200 dark:text-slate-200",
								)}
							>
								{x.entriesCount}
							</P>
						}
						onFocus={() => onFocus(x)}
						className={cn(
							"border-0 px-4 py-1.5 highlighted:scale-105",
							x.seasonNumber === selected && "bg-slate-50/15",
						)}
						textClassName="font-headers font-semibold text-slate-300 dark:text-slate-300 group-highlighted:text-slate-50"
					/>
				))}
			</ScrollView>
		</FocusGroup>
	);
};

const TabsLoader = () => (
	<View className="flex-row gap-2 px-10">
		{[...Array(3)].map((_, i) => (
			<Skeleton key={i} variant="round" className="h-8 w-28" />
		))}
	</View>
);

export const SeasonsRow = ({ serie }: { serie: Serie }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();
	const show = detailsHero(serie, preferOriginal, t);

	const next = serie.nextEntry ?? serie.firstEntry;
	const [season, setSelected] = useState(
		next?.kind === "episode" ? next.seasonNumber : undefined,
	);
	const [focused, setFocused] = useState<ViewInstance | null>(null);
	const [initial, setInitial] = useState<ViewInstance | null>(null);
	const target = focused ?? initial;

	return (
		<SelectedSeason.Provider value={season}>
			{/* entering from outside skips the tabs and lands on the card */}
			<FocusGroup destinations={target ? [target] : []}>
				<Suspense fallback={<TabsLoader />}>
					<SeasonTabs
						slug={serie.slug}
						selected={season}
						onFocus={(season) => setHero(seasonHero(season, show, t))}
					/>
				</Suspense>
				<Suspense fallback={<RowLoader />}>
					<FocusGroup destinations={target ? [target] : []}>
						<EntriesRow
							serie={serie}
							initialRef={setInitial}
							onEntryFocus={(entry, view, season) => {
								setFocused(view);
								setHero(entryDetailsHero(entry, show, t));
								if (season !== undefined) setSelected(season);
							}}
						/>
					</FocusGroup>
				</Suspense>
			</FocusGroup>
		</SelectedSeason.Provider>
	);
};
