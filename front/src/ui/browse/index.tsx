import { useDeferredValue } from "react";
import { ItemGrid, ItemList, itemMap } from "~/components/items";
import { InfiniteFetch } from "~/data";
import { useAccount } from "~/providers/account-context";
import { useSetting } from "~/ui/settings/base";
import { useQueryState } from "~/utils";
import { BrowseSettings } from "./header";
import { browseQuery, type SortBy } from "./types";

export const BrowsePage = () => {
	const account = useAccount();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const showCollectionItems =
		account?.claims.settings.showCollectionItems ?? false;
	const [filter, setFilter] = useQueryState("filter", "");
	const [sort, setSort] = useQueryState("sort", "name");
	const [search] = useQueryState("q", "");
	const sortOrd = sort.startsWith("-") ? "desc" : "asc";
	const sortBy = (sort.startsWith("-") ? sort.substring(1) : sort) as SortBy;
	const listFilter = useDeferredValue(filter);
	const listSortBy = useDeferredValue(sortBy);
	const listSortOrd = useDeferredValue(sortOrd);
	const listSearch = useDeferredValue(search);

	const [layout, setLayout] = useQueryState<"grid" | "list">("layout", "grid");
	const LayoutComponent = layout === "grid" ? ItemGrid : ItemList;

	return (
		<InfiniteFetch
			key={layout}
			extraData={preferOriginal}
			query={browseQuery({
				filter: listFilter,
				sortBy: listSortBy,
				sortOrd: listSortOrd,
				search: listSearch,
				showCollectionItems,
			})}
			layout={LayoutComponent.layout}
			Header={
				<BrowseSettings
					sortBy={sortBy}
					sortOrd={sortOrd}
					setSort={(key, ord) => {
						setSort(ord === "desc" ? `-${key}` : key);
					}}
					filter={filter}
					setFilter={setFilter}
					layout={layout}
					setLayout={setLayout}
				/>
			}
			Render={({ item }) => (
				<LayoutComponent {...itemMap(item, preferOriginal)} />
			)}
			Loader={() => <LayoutComponent.Loader />}
		/>
	);
};
