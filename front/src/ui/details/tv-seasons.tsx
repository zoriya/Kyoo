import type { LegendListRef } from "@legendapp/list/react-native";
import type { TFunction } from "i18next";
import {
	createContext,
	type Ref,
	Suspense,
	useContext,
	useImperativeHandle,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions, View, type ViewInstance } from "react-native";
import Animated from "react-native-reanimated";
import { EntryBox, entryDisplayNumber, entryMap } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import { ItemGrid } from "~/components/items";
import {
	InfiniteView,
	type QueryIdentifier,
	useInfiniteDLE,
	useInfiniteFetch,
} from "~/data";
import type { Entry, Season, Serie } from "~/models";
import {
	FocusGroup,
	P,
	rem,
	Skeleton,
	Tabs,
	useBreakpointMap,
} from "~/primitives";
import { useSetting } from "~/ui/settings/base";
import { useSetHero } from "~/ui/tv-hero";
import { displayRuntime } from "~/utils";
import { EntryOrSeason, SeasonHeader } from "./season";
import { type DetailsItem, detailsHero } from "./tv";

const cardWidth = rem(72);
const markerWidth = rem(34);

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

const SeasonMarker = ({
	season,
	width,
}: {
	season: { seasonNumber: number; entriesCount?: number };
	width: number;
}) => {
	const selected = useContext(SelectedSeason);
	const rank = (x: number) => (x === 0 ? Number.POSITIVE_INFINITY : x);
	const hidden =
		selected !== undefined && rank(season.seasonNumber) <= rank(selected);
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
					{season.seasonNumber === 0
						? t("show.specials")
						: t("show.season", { number: season.seasonNumber })}
				</P>
				{season.entriesCount !== undefined && (
					<P className="text-sm text-slate-400 dark:text-slate-400">
						{season.entriesCount}
					</P>
				)}
			</View>
		</Animated.View>
	);
};

const EntriesRow = ({
	serie,
	next,
	ref,
	initialRef,
	onEntryFocus,
	onPlay,
	focusInitial,
}: {
	serie: Serie;
	// the entry the row opens on
	next: Entry | null | undefined;
	ref: Ref<{ jump: (season: Season) => void }>;
	initialRef: (v: ViewInstance | null) => void;
	onEntryFocus: (
		entry: Entry,
		view: ViewInstance | null,
		season: number | undefined,
	) => void;
	onPlay?: (videoSlug: string) => void;
	focusInitial?: boolean;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const list = useRef<LegendListRef>(null);
	const [pivot, setPivot] = useState(next?.order);
	const after = useInfiniteDLE(EntriesRow.query(serie.slug, pivot, false));
	const before = useInfiniteDLE(EntriesRow.query(serie.slug, pivot, true));
	const specials = useInfiniteDLE({
		schema: EntryOrSeason,
		path: ["api", "series", serie.slug, "entries"],
		params: { filter: "seasonNumber eq 0", sort: "order" },
		infinite: true,
		enabled: !after.hasNextPage && !after.isFetching,
	});
	const specialsStart = before.items.length + after.items.length;
	const items = useMemo(
		() => [
			...before.items.toReversed(),
			...after.items,
			...(specials.items.length
				? [
						{ kind: "season" as const, id: "specials", seasonNumber: 0 },
						...specials.items,
					]
				: []),
		],
		[before.items, after.items, specials.items],
	);
	const hasNextPage = after.hasNextPage || specials.hasNextPage;

	const { gap } = useBreakpointMap(ItemGrid.layout);
	const { width } = useWindowDimensions();
	const pinned = gap + rem(8);
	// a season too short to fill the row has a wider marker after it
	const widthOf = (i: number) => {
		const previous = items.findLastIndex(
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
		const marker = items.findIndex((x, j) => j > i && x.kind === "season");
		if (marker === -1 && hasNextPage) return pinned;
		const remaining = (marker === -1 ? items.length : marker) - i;
		const span =
			remaining * cardWidth +
			(remaining - 1) * gap +
			(marker === -1 ? 0 : gap + widthOf(marker));
		// a last season too short to fill the row starts on the left too
		const first = items.findLastIndex((x, j) => j < i && x.kind === "season");
		return Math.max(
			pinned,
			Math.min(
				width - gap - span,
				pinned + (i - first - 1) * (cardWidth + gap),
			),
		);
	};

	const [picking, setPicking] = useState<EntrySelectEntry | null>(null);
	const [jumped, setJumped] = useState<number>();
	const focusIndex = items.findIndex(
		(x, i) =>
			x.kind !== "season" &&
			(jumped === undefined
				? i >= before.items.length
				: (i >= specialsStart ? 0 : x.seasonNumber) === jumped),
	);

	useImperativeHandle(ref, () => ({
		jump: (season) => {
			setJumped(season.seasonNumber);
			const target = items.findIndex(
				(x, i) =>
					x.kind !== "season" &&
					(i >= specialsStart ? 0 : x.seasonNumber) === season.seasonNumber,
			);
			if (target > 0 || (target === 0 && !before.hasNextPage)) {
				list.current?.scrollToIndex({
					index: target,
					viewOffset: snapOf(target),
					// the cards a long scroll goes through aren't drawn in time
					animated: Math.abs(target - list.current.getState().start) < 8,
				});
			} else if (season.seasonNumber === 0) {
				// nothing after it: the row opens on the specials section
				setPivot(Number.MAX_SAFE_INTEGER);
			} else if (season.startOrder != null) {
				setPivot(season.startOrder);
			}
		},
	}));

	if (
		(after.isFetching && !after.items.length) ||
		(before.isFetching && !before.items.length) ||
		(pivot === Number.MAX_SAFE_INTEGER && !specials.items.length)
	)
		return <RowLoader />;

	const start = items.findIndex(
		(x, i) => i >= before.items.length && x.kind !== "season",
	);
	return (
		<>
			<InfiniteView
				key={pivot}
				ref={list}
				rememberFocus={false}
				// a card that isn't drawn yet would let the focus escape the row
				trapFocusLeft={before.hasNextPage}
				source={{
					items,
					hasNextPage,
					fetchNextPage: after.hasNextPage
						? after.fetchNextPage
						: specials.fetchNextPage,
					isFetching: after.isFetching || specials.isFetching,
					refetch: () => Promise.all([before.refetch(), after.refetch()]),
					isRefetching: before.isRefetching || after.isRefetching,
				}}
				// specials are listed twice, in their season and in the specials one
				getKey={(item, i) =>
					i > specialsStart ? `specials-${item.id}` : item.id
				}
				onStartReached={
					before.hasNextPage && !before.isFetching
						? () => before.fetchNextPage()
						: undefined
				}
				maintainVisibleContentPosition={{ data: true }}
				layout={{ ...ItemGrid.layout, size: cardWidth, layout: "horizontal" }}
				initialScrollIndex={
					start > 0 ? { index: start, viewOffset: snapOf(start) } : undefined
				}
				snapToAlignment="item"
				scrollAnimationDuration={300}
				// room to pin a short last season to the left
				contentContainerStyle={{ paddingLeft: pinned, paddingRight: width }}
				extraData={focusIndex}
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
								ref={i === focusIndex ? initialRef : undefined}
								hasTVPreferredFocus={focusInitial && i === focusIndex}
								name={
									item.kind === "movie"
										? item.name
										: `${entryDisplayNumber(item)} · ${item.name ?? t("show.episodeNoMetadata")}`
								}
								number={null}
								description={[
									displayRuntime(item.runtime),
									item.kind === "movie" && item.airDate?.getFullYear(),
								]
									.filter((x) => x)
									.join(" · ")}
								runtime={null}
								onPress={
									onPlay && item.videos?.length
										? () => onPlay(item.videos![0].slug)
										: undefined
								}
								onFocus={(e) => {
									onEntryFocus(
										item,
										e.currentTarget as ViewInstance,
										i >= specialsStart ? 0 : (item.seasonNumber ?? undefined),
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
			<EntrySelect
				entry={picking}
				onClose={() => setPicking(null)}
				onPlay={
					onPlay &&
					((slug) => {
						setPicking(null);
						onPlay(slug);
					})
				}
			/>
		</>
	);
};

EntriesRow.query = (
	slug: string,
	pivot: number | undefined,
	before: boolean,
): QueryIdentifier<EntryOrSeason> => ({
	schema: EntryOrSeason,
	path: ["api", "series", slug, "entries"],
	params: {
		filter: [
			pivot !== undefined && `order ${before ? "lt" : "ge"} ${pivot}`,
			"(kind eq episode or isAvailable eq true or content eq story)",
		]
			.filter((x) => x)
			.join(" and "),
		sort: before ? "-order" : "order",
		includeSeasons: true,
	},
	infinite: true,
	enabled: !before || pivot !== undefined,
});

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
	onSelect,
}: {
	slug: string;
	selected: number | undefined;
	onSelect: (season: Season) => void;
}) => {
	const { t } = useTranslation();
	const { items } = useInfiniteFetch(SeasonHeader.query(slug));
	const seasons = items.filter((x) => x.entriesCount > 0);
	if (seasons.length <= 1) return null;

	return (
		<View className="flex-row">
			<Tabs
				className="px-10"
				tabClassName="bg-slate-50/15"
				tabs={seasons.map((x) => ({
					label:
						x.seasonNumber === 0
							? t("show.specials")
							: t("show.season", { number: x.seasonNumber }),
					value: x.seasonNumber,
					subtitle: `${x.entriesCount}`,
				}))}
				value={selected}
				setValue={(x) => onSelect(seasons.find((s) => s.seasonNumber === x)!)}
			/>
		</View>
	);
};

const TabsLoader = () => (
	<View className="flex-row gap-2 px-10">
		{[...Array(3)].map((_, i) => (
			<Skeleton key={i} variant="custom" className="h-9 w-24 rounded-full" />
		))}
	</View>
);

export const SeasonsRow = ({
	serie,
	current,
	onPlay,
	focusInitial,
	onEntryFocus,
}: {
	serie: Serie;
	// the player: open on the entry being watched, play in place, take the focus
	current?: Entry | null;
	onPlay?: (videoSlug: string) => void;
	focusInitial?: boolean;
	onEntryFocus?: () => void;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();
	const show = detailsHero(serie, preferOriginal, t);

	const next = current ?? serie.nextEntry ?? serie.firstEntry;
	const [season, setSelected] = useState(next?.seasonNumber ?? undefined);
	const row = useRef<{ jump: (season: Season) => void }>(null);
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
						onSelect={(season) => {
							row.current?.jump(season);
							setSelected(season.seasonNumber);
							// going down lands on the season's first card
							setFocused(null);
						}}
					/>
				</Suspense>
				<Suspense fallback={<RowLoader />}>
					<FocusGroup destinations={target ? [target] : []}>
						<EntriesRow
							serie={serie}
							next={next}
							ref={row}
							initialRef={setInitial}
							onPlay={onPlay}
							focusInitial={focusInitial}
							onEntryFocus={(entry, view, season) => {
								setFocused(view);
								onEntryFocus?.();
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
