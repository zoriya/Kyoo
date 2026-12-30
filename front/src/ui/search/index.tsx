import {
	type ComponentProps,
	createContext,
	useContext,
	useDeferredValue,
	useEffect,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ItemGrid, itemMap } from "~/components/items";
import { InfiniteFetch, type QueryIdentifier } from "~/data";
import { Show } from "~/models";
import { P, rem } from "~/primitives";
import { EmptyView } from "~/ui/empty-view";
import { HeroDetails, showHero } from "~/ui/home/hero-details";
import { useSetting } from "~/ui/settings/base";
import { fadeHeight, TvHero, useSetHero } from "~/ui/tv-hero";
import { SearchKeyboard } from "./keyboard";

const TypingContext = createContext(true);

const TopHit = ({ item }: { item: Show | null }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();
	const typing = useContext(TypingContext);
	useEffect(() => {
		if (typing || !item)
			setHero(item ? showHero(item, preferOriginal, t) : null, {
				header: !item,
			});
	}, [typing, item, setHero, preferOriginal, t]);
	return null;
};

const Details = (props: ComponentProps<typeof HeroDetails>) => (
	<View className="ml-90 flex-1">
		<HeroDetails {...props} />
	</View>
);

const Results = ({
	query,
	search,
	onFocus,
}: {
	query: QueryIdentifier<Show>;
	search: string;
	onFocus: () => void;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	return (
		<>
			<P className="ml-90 pl-3 font-headers text-xl font-semibold text-slate-200 dark:text-slate-200">
				{search ? t("search.results") : t("search.recentlyAdded")}
			</P>
			<InfiniteFetch
				query={query}
				layout={SearchPage.layout}
				extraData={preferOriginal}
				Render={({ item, index }) => (
					<View scrollSnapOffset={fadeHeight} collapsable={false}>
						{index === 0 && <TopHit item={item} />}
						<ItemGrid
							{...itemMap(item, preferOriginal)}
							onFocus={() => {
								onFocus();
								setHero(showHero(item, preferOriginal, t));
							}}
						/>
					</View>
				)}
				Loader={() => <ItemGrid.Loader />}
				Empty={
					<>
						<TopHit item={null} />
						<EmptyView message={t("search.empty")} />
					</>
				}
				className="ml-90 flex-1"
				snapToAlignment="item"
				scrollAnimationDuration={380}
				fadingEdgeLength={{ start: fadeHeight, end: 0 }}
				contentContainerStyle={{
					paddingTop: fadeHeight,
					paddingBottom: rem(50),
					paddingRight: rem(8),
				}}
			/>
		</>
	);
};

export const SearchPage = () => {
	const [value, setValue] = useState("");
	const [typing, setTyping] = useState(true);
	const search = useDeferredValue(value.trim());

	return (
		<View className="flex-1">
			<TvHero Item={Details} header={<View />} headerClassName="h-12">
				<TypingContext value={typing}>
					<Results
						query={SearchPage.query(search)}
						search={search}
						onFocus={() => setTyping(false)}
					/>
				</TypingContext>
			</TvHero>
			<View className="absolute inset-y-0 left-0">
				<SearchKeyboard
					value={value}
					onChange={setValue}
					onFocus={() => setTyping(true)}
				/>
			</View>
		</View>
	);
};

SearchPage.layout = {
	...ItemGrid.layout,
	numColumns: 6,
};

SearchPage.query = (search: string): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "shows"],
	params: {
		query: search || undefined,
		sort: !search ? "-createdAt" : undefined,
		filter: "isAvailable eq true",
	},
	// abort the request of the previous query as you type
	cancelPrevious: true,
});
