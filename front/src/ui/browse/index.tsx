import SearchOff from "@material-symbols/svg-400/rounded/search_off.svg";
import { useNavigation } from "expo-router";
import { useIsFocused } from "expo-router/react-navigation";
import { useDeferredValue, useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ItemGrid, itemMap, useItemGridLayout } from "~/components/items";
import { InfiniteView, useInfiniteDLE } from "~/data";
import { rem, useBreakpointValue } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { EmptyView } from "~/ui/empty-view";
import { RequestSearch } from "~/ui/requests";
import { useSetting } from "~/ui/settings/base";
import { useQueryState } from "~/utils";
import { BrowseSettings } from "./header";
import { browseQuery, type SortBy } from "./types";

export const BrowsePage = () => {
	const { t } = useTranslation();
	const account = useAccount();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const showCollectionItems =
		account?.claims.settings.showCollectionItems ?? false;
	const [filter, setFilter] = useQueryState("filter", "");
	const [sort, setSort] = useQueryState("sort", "name");
	const [search, setSearch] = useQueryState("q", "");
	const sortOrd = sort.startsWith("-") ? "desc" : "asc";
	const sortBy = (sort.startsWith("-") ? sort.substring(1) : sort) as SortBy;
	const listFilter = useDeferredValue(filter);
	const listSortBy = useDeferredValue(sortBy);
	const listSortOrd = useDeferredValue(sortOrd);
	const listSearch = useDeferredValue(search);
	const source = useInfiniteDLE(
		browseQuery({
			filter: listFilter,
			sortBy: listSortBy,
			sortOrd: listSortOrd,
			search: listSearch,
			showCollectionItems,
		}),
	);
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });

	const nav = useNavigation();
	const focused = useIsFocused();
	useLayoutEffect(() => {
		if (!focused) return;
		const stack = nav.getParent();
		stack?.setOptions({ headerShadowVisible: false });
		return () => stack?.setOptions({ headerShadowVisible: undefined });
	}, [nav, focused]);

	return (
		<View className="flex-1">
			<BrowseSettings
				sortBy={sortBy}
				sortOrd={sortOrd}
				setSort={(key, ord) => {
					setSort(ord === "desc" ? `-${key}` : key);
				}}
				filter={filter}
				setFilter={setFilter}
				searching={!!search}
			/>
			<InfiniteView
				extraData={preferOriginal}
				source={source}
				layout={useItemGridLayout(padding)}
				contentContainerStyle={{
					paddingTop: rem(6),
					paddingBottom: rem(18),
					paddingLeft: padding,
					paddingRight: padding,
				}}
				Footer={
					source.items.length ? <RequestSearch query={listSearch} /> : undefined
				}
				Render={({ item }) => <ItemGrid {...itemMap(item, preferOriginal)} />}
				Empty={
					<EmptyView
						icon={SearchOff}
						title={t("browse.empty-title")}
						message={t(search ? "search.empty" : "browse.empty")}
						action={
							filter
								? {
										text: t("browse.clear-filters"),
										onPress: () => setFilter(""),
									}
								: search &&
										account?.claims.permissions.includes("requests.create")
									? {
											text: t("requests.search"),
											href: `/request?q=${encodeURIComponent(search)}`,
										}
									: undefined
						}
						secondary={
							search
								? {
										text: t("browse.clear-search"),
										onPress: () => setSearch(""),
									}
								: undefined
						}
					/>
				}
				Loader={() => <ItemGrid.Loader />}
			/>
		</View>
	);
};
