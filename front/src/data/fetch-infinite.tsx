import type {
	LegendListComponent,
	LegendListProps,
	LegendListRef,
} from "@legendapp/list/react-native";
import { LegendList } from "@legendapp/list/react-native";
import {
	type ComponentType,
	type ReactElement,
	type Ref,
	useMemo,
} from "react";
import { Platform, type ViewStyle } from "react-native";
import { createAnimatedComponent } from "react-native-reanimated";
import { withUniwind } from "uniwind";
import {
	type Breakpoint,
	FocusGroup,
	HR,
	useBreakpointMap,
} from "~/primitives";

const AnimatedLegendList = createAnimatedComponent(
	withUniwind(LegendList, {
		style: { fromClassName: "className" },
		// legend-list handles contentContainerClassName itself on web
		...(Platform.OS !== "web" && {
			contentContainerStyle: { fromClassName: "contentContainerClassName" },
		}),
	}),
) as LegendListComponent;

export type Layout = {
	numColumns: Breakpoint<number>;
	size: Breakpoint<number>;
	gap: Breakpoint<number>;
	layout: "grid" | "horizontal" | "vertical";
};

export const InfiniteView = <Data, Type extends string = string>({
	source: {
		items,
		fetchNextPage,
		hasNextPage,
		isFetching,
		refetch,
		isRefetching,
	},
	placeholderCount = 4,
	getKey,
	getItemType,
	getStickyIndices,
	Render,
	Loader,
	layout,
	Empty,
	Divider,
	Header,
	Footer,
	fetchMore = true,
	rememberFocus = true,
	trapFocusLeft = false,
	contentContainerStyle,
	columnWrapperStyle,
	...props
}: {
	source: {
		items?: Data[];
		fetchNextPage: () => unknown;
		hasNextPage: boolean;
		isFetching: boolean;
		refetch: () => unknown;
		isRefetching: boolean;
	};
	placeholderCount?: number;
	ref?: Ref<LegendListRef>;
	layout: Layout;
	horizontal?: boolean;
	getKey?: (item: Data, index: number) => string;
	getItemType?: (item: Data, index: number) => Type;
	getStickyIndices?: (items: Data[]) => number[];
	stickyHeaderConfig?: LegendListProps["stickyHeaderConfig"];
	snapToAlignment?: LegendListProps["snapToAlignment"];
	scrollAnimationDuration?: number;
	fadingEdgeLength?: { start: number; end: number };
	drawDistance?: LegendListProps["drawDistance"];
	initialScrollIndex?: LegendListProps["initialScrollIndex"];
	extraData?: LegendListProps["extraData"];
	getFixedItemSize?: LegendListProps["getFixedItemSize"];
	Render: (props: { item: Data; index: number }) => ReactElement | null;
	Loader: (props: { index: number }) => ReactElement | null;
	Empty?: ReactElement;
	Divider?: true | ComponentType;
	Header?: ComponentType<{ children: ReactElement }> | ReactElement;
	Footer?: ComponentType<{ children: ReactElement }> | ReactElement;
	fetchMore?: boolean;
	rememberFocus?: boolean;
	trapFocusLeft?: boolean;
	className?: string;
	style?: LegendListProps["style"];
	contentContainerClassName?: string;
	contentContainerStyle?: ViewStyle;
	onStartReached?: LegendListProps["onStartReached"];
	maintainVisibleContentPosition?: LegendListProps["maintainVisibleContentPosition"];
	onScroll?: LegendListProps["onScroll"];
	onLayout?: LegendListProps["onLayout"];
	scrollEventThrottle?: LegendListProps["scrollEventThrottle"];
	columnWrapperStyle?: Omit<ViewStyle, "gap" | "rowGap" | "columnGap">;
}): ReactElement | null => {
	const { numColumns, size, gap } = useBreakpointMap(layout);

	const data = useMemo(() => {
		const count = items
			? numColumns - (items.length % numColumns)
			: placeholderCount;
		const placeholders = [...Array(count === 0 ? numColumns : count)].fill(0);
		if (!items) return placeholders;
		return isFetching && !isRefetching ? [...items, ...placeholders] : items;
	}, [items, isFetching, isRefetching, placeholderCount, numColumns]);

	const list = (
		<AnimatedLegendList
			data={data}
			recycleItems
			getItemType={getItemType}
			estimatedItemSize={size}
			stickyHeaderIndices={getStickyIndices?.(items ?? [])}
			renderItem={({ item, index }) =>
				item ? Render({ index, item }) : Loader({ index })
			}
			keyExtractor={(item: any, index) => {
				if (!item) return index + 1;
				return getKey ? getKey(item, index) : item.id;
			}}
			horizontal={layout.layout === "horizontal"}
			numColumns={layout.layout === "horizontal" ? 1 : numColumns}
			onEndReached={
				fetchMore && hasNextPage && !isFetching
					? () => fetchNextPage()
					: undefined
			}
			onEndReachedThreshold={
				Platform.isTV && layout.layout !== "horizontal" ? 3 : 0.5
			}
			onRefresh={layout.layout !== "horizontal" ? refetch : undefined}
			refreshing={isRefetching}
			ListHeaderComponent={Header}
			ListHeaderComponentStyle={
				// Cancel the content padding for the header so banners/headers stay
				// full-bleed while the items keep their outer margin.
				// (legend-list doesn't expand marginHorizontal on web)
				layout.layout === "horizontal"
					? undefined
					: { marginLeft: -gap, marginRight: -gap }
			}
			ListEmptyComponent={Empty}
			ListFooterComponent={Footer}
			ItemSeparatorComponent={
				Divider === true ? HR : (Divider as any) || undefined
			}
			showsHorizontalScrollIndicator={
				Platform.OS === "web" && layout.layout === "horizontal"
			}
			showsVerticalScrollIndicator={
				Platform.OS === "web" && layout.layout !== "horizontal"
			}
			contentContainerStyle={{
				// Outer margin lives here (columnWrapperStyle only forwards gap/rowGap/
				// columnGap to LegendList, so margins set there are dropped)
				paddingHorizontal: gap,
				// the empty view is rendered as is in the content container, which only
				// takes its content's width in horizontal lists.
				...(layout.layout === "horizontal" && items?.length === 0
					? { flexGrow: 1 }
					: {}),
				...contentContainerStyle,
			}}
			columnWrapperStyle={{
				gap,
				...columnWrapperStyle,
			}}
			focusable={false}
			scrollEnabled={layout.layout !== "horizontal" || !!items?.length}
			{...props}
		/>
	);

	// A row is a focus group of its own: coming back to it from another row lands
	// on the card the user left it on, rather than on whatever the focus finder
	// decides is geometrically closest.
	if (layout.layout === "horizontal")
		return items?.length ? (
			<FocusGroup
				autoFocus={rememberFocus}
				trapFocusLeft={trapFocusLeft}
				trapFocusRight
				focusable
			>
				{list}
			</FocusGroup>
		) : (
			list
		);
	return list;
};
