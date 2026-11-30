import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { ItemGrid, itemMap } from "~/components/items";
import { ItemDetails } from "~/components/items/item-details";
import {
	OfflineBoundary,
	OfflineView,
	type QueryIdentifier,
	useInfiniteFetch,
} from "~/data";
import { Show } from "~/models";
import { showImages } from "~/models/utils/images";
import { useBreakpointMap } from "~/primitives";
import { useSetting } from "~/ui/settings/base";
import { useSetHero } from "~/ui/tv-hero";
import { getDisplayDate } from "~/utils";
import { EntryList } from "./entry-list";
import { Header } from "./genre";
import { showHero } from "./hero-details";

const itemCount = 6;

export const RecommendedRow = ({ query }: { query: QueryIdentifier<Show> }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	return (
		<Header title={t("home.recommended")}>
			<EntryList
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
		<OfflineBoundary
			fallback={(retry) => (
				<View>
					<Header title={t("home.recommended")} />
					<OfflineView retry={retry} />
				</View>
			)}
		>
			<RecommendedList />
		</OfflineBoundary>
	);
};

const RecommendedList = () => {
	const { t } = useTranslation();
	const { numColumns, gap } = useBreakpointMap(ItemDetails.layout);
	const { items } = useInfiniteFetch(Recommended.query());
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");

	return (
		<View>
			<Header title={t("home.recommended")} />
			<View className="flex-1 flex-row" style={{ gap, margin: gap }}>
				{[...Array(numColumns)].map((_, x) => (
					<View key={x} className="flex-1" style={{ gap }}>
						{[...Array(itemCount / numColumns)].map((_, y) => {
							if (!items) return <ItemDetails.Loader key={y} />;
							const item = items[x * (itemCount / numColumns) + y];
							if (!item) return null;
							return (
								<ItemDetails
									key={y}
									scrollSnapAlign="start"
									id={item.id}
									slug={item.slug}
									kind={item.kind}
									name={item.name}
									tagline={
										item.kind !== "collection" && "tagline" in item
											? item.tagline
											: null
									}
									description={item.description}
									poster={showImages(item, preferOriginal).poster}
									subtitle={
										item.kind !== "collection" ? getDisplayDate(item) : null
									}
									genres={
										item.kind !== "collection" && "genres" in item
											? item.genres
											: null
									}
									href={item.href}
									playHref={item.kind !== "collection" ? item.playHref : null}
									watchStatus={
										(item.kind !== "collection" && item.watchStatus?.status) ||
										null
									}
									availableCount={
										item.kind === "serie" ? item.availableCount : null
									}
									seenCount={
										item.kind === "serie" ? item.watchStatus?.seenCount : null
									}
									videoSlug={
										item.kind === "movie" && item.videos?.length === 1
											? item.videos[0].slug
											: null
									}
								/>
							);
						})}
					</View>
				))}
			</View>
		</View>
	);
};

Recommended.query = (): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "shows"],
	params: {
		sort: "random",
		limit: Platform.isTV ? 10 : itemCount,
		with: ["firstEntry"],
	},
});
