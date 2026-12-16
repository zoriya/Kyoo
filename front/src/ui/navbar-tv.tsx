import Browse from "@material-symbols/svg-400/rounded/browse-fill.svg";
import Home from "@material-symbols/svg-400/rounded/home-fill.svg";
import Person from "@material-symbols/svg-400/rounded/person-fill.svg";
import Search from "@material-symbols/svg-400/rounded/search-fill.svg";
import Settings from "@material-symbols/svg-400/rounded/settings.svg";
import {
	defaultTabsSlotRender,
	TabList,
	TabSlot,
	Tabs,
	TabTrigger,
	type TabTriggerSlotProps,
} from "expo-router/ui";
import type { ComponentProps, ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewInstance } from "react-native";
import Animated, {
	interpolateColor,
	makeMutable,
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useCSSVariable } from "uniwind";
import {
	Avatar,
	FocusGroup,
	Icon,
	P,
	PressableFeedback,
	rem,
	useLinkTo,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { cn } from "~/utils";
import KyooLongLogo from "~public/icon-long.svg";

// `TabList asChild` spreads its child's style into a new object each render,
// reanimated then loses track of the animated style and drops its values.
const RailGuide = ({
	animatedStyle,
	style,
	className,
	children,
	...props
}: ComponentProps<typeof FocusGroup> & {
	animatedStyle: ComponentProps<typeof Animated.View>["style"];
}) => (
	<Animated.View style={[style, animatedStyle]} className={className}>
		<FocusGroup className="flex-1 gap-0.5 p-2" {...props}>
			{children}
		</FocusGroup>
	</Animated.View>
);

const collapsedWidth = rem(18);
// rgb set by the hero (a dark shade of its backdrop), null elsewhere. the rail
// only follows it while open, it would render again on every hero change otherwise
let heroTint: number[] | null = null;
const railTint = makeMutable<number[] | null>(null);
let railOpened = false;
export const setHeroTint = (value: number[] | null) => {
	heroTint = value;
	if (railOpened) railTint.set(value);
};
const expandedWidth = rem(65);

export const TvTabs = () => {
	const { t } = useTranslation();
	const account = useAccount();
	const expanded = useSharedValue(0);
	const slide = useAnimatedStyle(() => ({
		transform: [
			{ translateX: expanded.value * (expandedWidth - collapsedWidth) },
		],
	}));
	const background = useCSSVariable("--color-background") as string;
	const grow = useAnimatedStyle(() => {
		const c = railTint.value;
		return {
			width: collapsedWidth + expanded.value * (expandedWidth - collapsedWidth),
			backgroundColor: interpolateColor(
				expanded.value,
				[0, 1],
				[
					"transparent",
					c
						? `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`
						: background,
				],
			),
			boxShadow: `0 0 48px rgba(0, 0, 0, ${(0.5 * expanded.value).toFixed(3)})`,
		};
	});

	const uncovered = useAnimatedStyle(() => {
		const c = railTint.value;
		return {
			backgroundColor: c
				? `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`
				: background,
		};
	});

	return (
		<Tabs asChild>
			<Animated.View className="flex-1 flex-row" style={uncovered}>
				<View style={{ width: collapsedWidth }} />
				<Animated.View style={[{ flex: 1 }, slide]}>
					<FocusGroup autoFocus style={{ flex: 1 }}>
						<TabSlot
							style={{ flex: 1, marginLeft: -collapsedWidth }}
							renderFn={(descriptor, options) =>
								defaultTabsSlotRender(
									{
										...descriptor,
										render: () => (
											<View style={{ flex: 1, paddingLeft: collapsedWidth }}>
												{descriptor.render()}
											</View>
										),
									},
									options,
								)
							}
						/>
					</FocusGroup>
				</Animated.View>
				<TabList asChild style={{ flexDirection: "column" }}>
					<RailGuide
						autoFocus
						trapFocusLeft
						trapFocusUp
						trapFocusDown
						onFocus={() => {
							railOpened = true;
							railTint.set(heroTint);
							expanded.set(withTiming(1, { duration: 250 }));
						}}
						onBlur={() => {
							railOpened = false;
							expanded.set(withTiming(0, { duration: 250 }));
						}}
						animatedStyle={grow}
						className="absolute inset-y-0 left-0 z-10 overflow-hidden"
					>
						<View className="mb-2 h-14 justify-center overflow-hidden pl-2">
							<KyooLongLogo
								color="#f0f2f5"
								style={{ height: rem(12.5), width: (531.15 / 149) * rem(12.5) }}
							/>
						</View>
						<TabTrigger name="search" href="/search" asChild>
							<RailItem label={t("navbar.search")} icon={Search} />
						</TabTrigger>
						<TabTrigger name="index" href="/" asChild>
							<RailItem label={t("navbar.home")} icon={Home} />
						</TabTrigger>
						<TabTrigger name="browse" href="/browse" asChild>
							<RailItem label={t("navbar.browse")} icon={Browse} />
						</TabTrigger>
						{account && (
							<TabTrigger name="profile" href="/profile" asChild>
								<RailItem label={t("navbar.profile")} icon={Person} />
							</TabTrigger>
						)}
						<View className="flex-1" />
						<RailItem
							href="/settings"
							label={t("misc.settings")}
							icon={Settings}
							small
						/>
						<RailItem
							href="/accounts"
							label={account?.username ?? t("navbar.login")}
							left={
								<Avatar
									account={account}
									placeholder={account?.username}
									alt={t("navbar.login")}
									className="h-7 w-7"
								/>
							}
						/>
					</RailGuide>
				</TabList>
			</Animated.View>
		</Tabs>
	);
};

const RailItem = ({
	href,
	label,
	icon,
	left,
	isFocused,
	small,
	ref,
	...props
}: TabTriggerSlotProps & {
	label: string;
	icon?: Icon;
	left?: ReactNode;
	small?: boolean;
}) => {
	const link = useLinkTo({ href });

	return (
		<PressableFeedback
			// expo-router types the ref with the legacy View class
			ref={ref as Ref<ViewInstance>}
			{...link}
			{...props}
			className={cn(
				"group h-14 flex-row items-center overflow-hidden rounded-full",
				"highlighted:bg-accent",
				small && "h-10",
				isFocused && "bg-slate-100/10",
			)}
		>
			<View className="aspect-square h-14 items-center justify-center">
				{left ??
					(icon && (
						<Icon
							icon={icon}
							className={cn(
								"h-7 w-7 fill-slate-400 dark:fill-slate-400",
								"group-highlighted:fill-slate-200",
								small && "h-5 w-5",
								isFocused && "fill-slate-200 dark:fill-slate-200",
							)}
						/>
					))}
			</View>
			<P
				numberOfLines={1}
				style={{ width: expandedWidth - collapsedWidth, flexShrink: 0 }}
				className={cn(
					"pl-1 font-headers text-lg text-slate-200 dark:text-slate-200",
					small && "text-sm",
				)}
			>
				{label}
			</P>
		</PressableFeedback>
	);
};
