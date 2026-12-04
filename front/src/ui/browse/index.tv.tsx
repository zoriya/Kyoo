import ArrowDownward from "@material-symbols/svg-400/rounded/arrow_downward.svg";
import ArrowUpward from "@material-symbols/svg-400/rounded/arrow_upward.svg";
import Tune from "@material-symbols/svg-400/rounded/tune.svg";
import {
	createContext,
	type Ref,
	useContext,
	useDeferredValue,
	useEffect,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewInstance } from "react-native";
import Animated from "react-native-reanimated";
import { ItemGrid, itemMap } from "~/components/items";
import { InfiniteFetch, type QueryIdentifier } from "~/data";
import type { Show } from "~/models";
import { Button, FocusGroup, rem, useBreakpointMap } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { EmptyView } from "~/ui/empty-view";
import { HeroDetails, showHero } from "~/ui/home/hero-details";
import { useSetting } from "~/ui/settings/base";
import { fadeHeight, TvHero, useSetHero } from "~/ui/tv-hero";
import { useQueryState } from "~/utils";
import { BrowseSettings, parseFilter } from "./header";
import { browseQuery, type SortBy, type SortOrd } from "./types";

// while the filters have the focus, the first show fills the hero
const FiltersContext = createContext(true);

const TopHit = ({ item }: { item: Show }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();
	const filters = useContext(FiltersContext);
	useEffect(() => {
		if (filters) setHero(showHero(item, preferOriginal, t));
	}, [filters, item, setHero, preferOriginal, t]);
	return null;
};

const Summary = ({
	filter,
	sortBy,
	sortOrd,
	visible,
	onPress,
	ref,
}: {
	filter: string;
	sortBy: SortBy;
	sortOrd: SortOrd;
	visible: boolean;
	onPress: () => void;
	ref: Ref<ViewInstance>;
}) => {
	const { t } = useTranslation();
	const { mediaType, includedGenres, excludedGenres, studioSlugs, staffSlugs } =
		parseFilter(filter);
	const text = [
		mediaType !== "all" &&
			t(`browse.mediatypekey.${mediaType as "movie" | "serie" | "collection"}`),
		...includedGenres.map((x) => t(`genres.${x}`)),
		...excludedGenres.map((x) => `${t("browse.not")} ${t(`genres.${x}`)}`),
		...studioSlugs,
		...staffSlugs,
		t(`browse.sortkey.${sortBy}`),
	]
		.filter((x) => x)
		.join(" · ");

	return (
		<Animated.View
			style={{
				opacity: visible ? 1 : 0,
				transitionProperty: "opacity",
				transitionDuration: "220ms",
			}}
		>
			<Button
				ref={ref}
				icon={Tune}
				text={text}
				ricon={sortOrd === "asc" ? ArrowUpward : ArrowDownward}
				onPress={onPress}
				focusable={visible}
				className="max-w-150 border-0 bg-black/60 py-1.5 pr-3 pl-1 highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45"
				textClassName="text-sm text-slate-200 dark:text-slate-200"
				iconClassName="h-5 w-5 fill-slate-200 dark:fill-slate-200"
			/>
		</Animated.View>
	);
};

const Grid = ({
	query,
	onRow,
}: {
	query: QueryIdentifier<Show>;
	onRow: (row: number) => void;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();
	const { numColumns } = useBreakpointMap(ItemGrid.layout);

	return (
		<InfiniteFetch
			query={query}
			layout={ItemGrid.layout}
			extraData={preferOriginal}
			Render={({ item, index }) => (
				<View scrollSnapOffset={fadeHeight} collapsable={false}>
					{index === 0 && <TopHit item={item} />}
					<ItemGrid
						{...itemMap(item, preferOriginal)}
						onFocus={() => {
							onRow(Math.floor(index / numColumns));
							setHero(showHero(item, preferOriginal, t));
						}}
					/>
				</View>
			)}
			Loader={() => <ItemGrid.Loader />}
			Empty={<EmptyView message={t("browse.empty")} />}
			snapToAlignment="item"
			scrollAnimationDuration={380}
			fadingEdgeLength={{ start: fadeHeight, end: 0 }}
			contentContainerStyle={{
				paddingTop: fadeHeight,
				paddingBottom: rem(50),
				// align the posters with the hero's text
				paddingLeft: rem(9),
				paddingRight: rem(8),
			}}
		/>
	);
};

export const BrowsePage = () => {
	const account = useAccount();
	const showCollectionItems =
		account?.claims.settings.showCollectionItems ?? false;
	const [filter, setFilter] = useQueryState("filter", "");
	const [sort, setSort] = useQueryState("sort", "name");
	const sortOrd = sort.startsWith("-") ? "desc" : "asc";
	const sortBy = (sort.startsWith("-") ? sort.substring(1) : sort) as SortBy;
	const query = browseQuery({
		filter: useDeferredValue(filter),
		sortBy: useDeferredValue(sortBy),
		sortOrd: useDeferredValue(sortOrd),
		showCollectionItems,
	});

	const [row, setRow] = useState(0);
	const [summary, setSummary] = useState<ViewInstance | null>(null);
	// past the first row, the filters fold into the summary to give the rows more room
	const folded = row > 0;

	return (
		<View className="flex-1">
			<TvHero Item={HeroDetails}>
				<FocusGroup
					onFocus={() => setRow(-1)}
				>
					<Animated.View
						className="overflow-hidden"
						style={{
							height: folded ? 0 : rem(16),
							opacity: folded ? 0 : 1,
							transitionProperty: ["height", "opacity"],
							transitionDuration: "250ms",
						}}
					>
						{!folded && (
							<BrowseSettings
								sortBy={sortBy}
								sortOrd={sortOrd}
								setSort={(key, ord) => {
									setSort(ord === "desc" ? `-${key}` : key);
								}}
								filter={filter}
								setFilter={setFilter}
								autoFocus={row < 0}
							/>
						)}
					</Animated.View>
				</FocusGroup>
				<FocusGroup autoFocus className="flex-1">
					<FiltersContext value={row < 0}>
						<Grid
							// new filters start back from the top
							key={JSON.stringify(query.params)}
							query={query}
							onRow={setRow}
						/>
					</FiltersContext>
				</FocusGroup>
				{/* right past the end of any row, go to the summary */}
				<FocusGroup
					destinations={folded && summary ? [summary] : []}
					className="absolute inset-y-0 right-0 w-2"
				/>
			</TvHero>
			<View className="absolute top-7 right-10">
				<Summary
					ref={setSummary}
					filter={filter}
					sortBy={sortBy}
					sortOrd={sortOrd}
					visible={folded}
					onPress={() => setRow(-1)}
				/>
			</View>
		</View>
	);
};
