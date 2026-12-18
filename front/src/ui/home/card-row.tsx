import type { LegendListRef } from "@legendapp/list/react-native";
import ChevronLeft from "@material-symbols/svg-400/rounded/chevron_left.svg";
import ChevronRight from "@material-symbols/svg-400/rounded/chevron_right.svg";
import { type ComponentProps, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { InfiniteFetch } from "~/data";
import { IconButton, rem, useBreakpointValue } from "~/primitives";
import { cn } from "~/utils";

const RowArrow = ({
	side,
	onPress,
}: {
	side: "left" | "right";
	onPress: () => void;
}) => {
	return (
		<IconButton
			icon={side === "left" ? ChevronLeft : ChevronRight}
			onPress={onPress}
			className={cn(
				"absolute top-[38%] h-11 w-11 -translate-y-1/2 items-center justify-center",
				"border border-outline bg-card shadow-lg shadow-black/50",
				"opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100 max-md:hidden",
				side === "left" ? "left-2" : "right-2",
			)}
			iconClassName="fill-slate-900 dark:fill-slate-50"
		/>
	);
};

export const CardRow = <Data,>(
	props: ComponentProps<typeof InfiniteFetch<Data>>,
) => {
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });
	const list = useRef<LegendListRef>(null);
	const [edges, setEdges] = useState({ start: true, end: true });
	const update = () => {
		const state = list.current?.getState();
		if (!state) return;
		setEdges((prev) =>
			prev.start === state.isAtStart && prev.end === state.isAtEnd
				? prev
				: { start: state.isAtStart, end: state.isAtEnd },
		);
	};
	const scrollBy = (direction: number) => {
		const state = list.current?.getState();
		if (!state) return;
		list.current?.scrollToOffset({
			offset: state.scroll + direction * state.scrollLength * 0.8,
			animated: true,
		});
	};

	return (
		<View className="group/row">
			<InfiniteFetch
				{...props}
				contentContainerStyle={{
					paddingLeft: padding,
					paddingRight: padding,
				}}
				ref={list}
				onLayout={update}
				onScroll={update}
				scrollEventThrottle={64}
			/>
			{Platform.OS === "web" && !edges.start && (
				<RowArrow side="left" onPress={() => scrollBy(-1)} />
			)}
			{Platform.OS === "web" && !edges.end && (
				<RowArrow side="right" onPress={() => scrollBy(1)} />
			)}
		</View>
	);
};
