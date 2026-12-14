import ChevronLeft from "@material-symbols/svg-400/rounded/chevron_left.svg";
import ChevronRight from "@material-symbols/svg-400/rounded/chevron_right.svg";
import { type ComponentRef, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import type { Falsy } from "~/utils";
import { cn } from "~/utils";
import { Icon, IconButton, type Icon as IconType } from "./icons";
import { PressableFeedback } from "./links";
import { P } from "./text";

export const Tabs = <T,>({
	tabs,
	value,
	setValue,
	className,
	disabled,
	...props
}: {
	tabs: (
		| {
				label: string;
				value: T;
				icon?: IconType;
				subtitle?: string;
		  }
		| Falsy
	)[];
	value: T | undefined;
	setValue: (value: T) => void;
	className?: string;
	disabled?: boolean;
}) => {
	const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
	// a mouse can't scroll horizontally, arrows show when there's more on a side
	const [offset, setOffset] = useState(0);
	const [width, setWidth] = useState(0);
	const [contentWidth, setContentWidth] = useState(0);

	return (
		<View className={cn("shrink", className)} {...props}>
			<ScrollView
				ref={scroll}
				horizontal
				showsHorizontalScrollIndicator={false}
				role="tablist"
				contentContainerClassName="gap-2"
				onScroll={(e) => setOffset(e.nativeEvent.contentOffset.x)}
				scrollEventThrottle={16}
				onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
				onContentSizeChange={(w) => setContentWidth(w)}
			>
				{tabs.map(
					(x) =>
						x && (
							<PressableFeedback
								key={`${x.value}`}
								role="tab"
								aria-selected={x.value === value}
								disabled={disabled}
								onPress={() => setValue(x.value)}
								className={cn(
									"h-9 flex-row items-center gap-2 rounded-full border px-3.5 outline-0",
									x.value === value
										? "border-accent bg-accent"
										: "border-outline highlighted:bg-slate-500/15",
									disabled && "opacity-50",
								)}
							>
								{x.icon && (
									<Icon
										icon={x.icon}
										className={cn(
											"h-4.5 w-4.5",
											x.value === value && "fill-white dark:fill-white",
										)}
									/>
								)}
								<P
									numberOfLines={1}
									className={cn(
										"text-sm font-semibold",
										x.value === value
											? "text-white dark:text-white"
											: "text-slate-800 dark:text-slate-200",
									)}
								>
									{x.label}
								</P>
								{x.subtitle && (
									<P
										className={cn(
											"text-xs font-medium",
											x.value === value
												? "text-purple-200 dark:text-purple-200"
												: "text-slate-500 dark:text-slate-400",
										)}
									>
										{x.subtitle}
									</P>
								)}
							</PressableFeedback>
						),
				)}
			</ScrollView>
			{offset > 1 && (
				<View className="absolute inset-y-0 left-0 justify-center bg-linear-to-r from-background from-60% to-transparent pr-6">
					<IconButton
						icon={ChevronLeft}
						onPress={() =>
							scroll.current?.scrollTo({
								x: offset - width * 0.8,
								animated: true,
							})
						}
						className="h-9 w-9 items-center justify-center border border-outline bg-background"
					/>
				</View>
			)}
			{offset + width < contentWidth - 1 && (
				<View className="absolute inset-y-0 right-0 justify-center bg-linear-to-l from-background from-60% to-transparent pl-6">
					<IconButton
						icon={ChevronRight}
						onPress={() =>
							scroll.current?.scrollTo({
								x: offset + width * 0.8,
								animated: true,
							})
						}
						className="h-9 w-9 items-center justify-center border border-outline bg-background"
					/>
				</View>
			)}
		</View>
	);
};
