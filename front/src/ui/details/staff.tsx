import type { LegendListRef } from "@legendapp/list/react-native";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import Animated from "react-native-reanimated";
import { ItemGrid } from "~/components/items";
import { InfiniteFetch, type QueryIdentifier } from "~/data";
import { type KImage, Role } from "~/models";
import {
	H2,
	Image,
	Link,
	P,
	PosterBackground,
	rem,
	Skeleton,
	useBreakpointMap,
	useBreakpointValue,
} from "~/primitives";
import { cn } from "~/utils";
import { EmptyView } from "../empty-view";

export const CharacterCard = ({
	href,
	name,
	subtitle,
	image,
	badge,
	badgeClassName,
	horizontal = false,
	onFocus,
}: {
	href: string;
	name: string;
	subtitle: string;
	image: KImage | null;
	badge: KImage | null;
	badgeClassName?: string;
	horizontal?: boolean;
	onFocus?: () => void;
}) => {
	const [focused, setFocused] = useState(false);

	return (
		<Link
			href={href}
			onFocus={() => {
				setFocused(true);
				onFocus?.();
			}}
			onBlur={() => setFocused(false)}
			{...(Platform.isTV && { android_ripple: undefined })}
			className={cn("group p-1 outline-0", horizontal && "w-50 tv:w-37.5")}
		>
			<Animated.View
				style={{
					transform: [{ scale: Platform.isTV && focused ? 1.07 : 1 }],
					transitionProperty: "transform",
					transitionDuration: "160ms",
				}}
			>
				<PosterBackground
					src={image}
					quality="low"
					alt=""
					contentPosition={{ top: "15%", left: "50%" }}
					// android antialiases the rounded clip of each layer on its own, what's
					// under the caption bleeds through its edges: keep it the caption's color
					{...(Platform.OS !== "web" && { imageStyle: { bottom: rem(2) } })}
					className="w-full rounded-lg bg-slate-950 ring-highlight group-highlighted:ring-3"
				>
					<View className="absolute -inset-x-px -bottom-px flex-row items-end bg-linear-to-t from-slate-950 from-30% to-transparent px-2 pt-7 pb-2">
						{badge && (
							<Image
								src={badge}
								quality="low"
								alt=""
								contentPosition={{ top: "15%", left: "50%" }}
								className={cn(
									"mr-2 h-14.5 w-11 rounded-sm border-2 border-slate-50/85",
									badgeClassName,
								)}
							/>
						)}
						<View className="min-w-0 flex-1">
							<P
								numberOfLines={2}
								adjustsFontSizeToFit
								minimumFontScale={0.75}
								className="text-sm font-medium text-slate-200 dark:text-slate-200 group-highlighted:text-slate-50 not-tv:group-highlighted:underline"
							>
								{name}
							</P>
							<P
								numberOfLines={2}
								className="text-xs text-slate-400 dark:text-slate-400"
							>
								{subtitle}
							</P>
						</View>
					</View>
				</PosterBackground>
			</Animated.View>
		</Link>
	);
};

CharacterCard.Loader = ({ horizontal = false }: { horizontal?: boolean }) => {
	return (
		<View className={cn("p-1", horizontal && "w-50 tv:w-37.5")}>
			<View className="aspect-2/3 w-full justify-end overflow-hidden rounded-lg bg-gray-500/20 px-2 pb-2 tv:bg-slate-50/10">
				<View className="flex-row items-end">
					<Skeleton variant="custom" className="mr-2 h-14.5 w-11 rounded-sm" />
					<View className="flex-1">
						<Skeleton className="w-full" />
						<Skeleton className="h-3 w-3/5" />
					</View>
				</View>
			</View>
		</View>
	);
};

export const Staff = ({
	kind,
	slug,
}: {
	kind: "serie" | "movie";
	slug: string;
}) => {
	const { t } = useTranslation();
	const padding = useBreakpointValue({ xs: rem(4), md: rem(10) });
	const [start, setStart] = useState(padding);
	const { gap } = useBreakpointMap(ItemGrid.layout);
	const ref = useRef<LegendListRef>(null);

	return (
		<View
			style={{ "--row-inset": `${start}px` } as any}
			className={cn(
				"pb-12 md:pb-18",
				// on chrome, the track only spans the cards. this needs the
				// ::-webkit-scrollbar rules, which the standard ones would override
				"**:scrollbar-auto! **:[scrollbar-color:auto]!",
				"[&_*::-webkit-scrollbar]:h-1.5",
				"[&_*::-webkit-scrollbar-track]:mx-(--row-inset)",
				"[&_*::-webkit-scrollbar-thumb]:rounded-full [&_*::-webkit-scrollbar-thumb]:bg-transparent",
				"[&_*:hover::-webkit-scrollbar-thumb]:bg-[#999]",
			)}
		>
			<View
				onLayout={(e) => setStart(e.nativeEvent.layout.x + padding)}
				className="mb-4 w-full max-w-7xl flex-row items-center justify-between self-center px-4 md:px-10"
			>
				<H2 className="text-[22px] font-bold text-slate-900 md:text-[26px] dark:text-white">
					{t("show.staff")}
				</H2>
			</View>
			<InfiniteFetch
				ref={ref}
				query={Staff.query(kind, slug)}
				layout={{ ...ItemGrid.layout, layout: "horizontal" }}
				Empty={<EmptyView message={t("show.staff-none")} className="py-6" />}
				Render={({ item }) => (
					<CharacterCard
						href={`/staff/${item.staff!.slug}`}
						name={item.staff!.name}
						subtitle={
							item.character
								? t("show.staff-as", { character: item.character.name })
								: t(`show.staff-kind.${item.kind}`)
						}
						image={item.character?.image ?? item.staff!.image}
						badge={item.character?.image ? item.staff!.image : null}
						horizontal
					/>
				)}
				Loader={() => <CharacterCard.Loader horizontal />}
				// web drops the end padding of overflowing content, a spacer keeps it
				Footer={<View style={{ width: start - rem(1) - gap }} />}
				contentContainerStyle={{
					paddingLeft: start - rem(1),
					paddingBottom: rem(1),
				}}
			/>
		</View>
	);
};

Staff.query = (
	kind: "serie" | "movie",
	slug: string,
): QueryIdentifier<Role> => ({
	path: ["api", `${kind}s`, slug, "staff"],
	schema: Role,
	infinite: true,
});
