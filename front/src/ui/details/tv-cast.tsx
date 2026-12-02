import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import Animated from "react-native-reanimated";
import { ItemGrid } from "~/components/items";
import type { KImage } from "~/models";
import { Image, ImageBackground, Link, P, Skeleton } from "~/primitives";
import { CardRow } from "~/ui/home/card-row";
import { EmptyView } from "../empty-view";
import { Staff } from "./staff";

export const CastCard = ({
	href,
	name,
	subtitle,
	image,
	characterImage,
	onFocus,
}: {
	href: string;
	name: string;
	subtitle: string;
	image: KImage | null;
	characterImage: KImage | null;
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
			className="group w-37.5 p-1 outline-0"
		>
			<Animated.View
				style={{
					transform: [{ scale: Platform.isTV && focused ? 1.07 : 1 }],
					transitionProperty: "transform",
					transitionDuration: "160ms",
				}}
			>
				<ImageBackground
					src={characterImage ?? image}
					quality="low"
					alt=""
					contentPosition={{ top: "15%", left: "50%" }}
					className="h-57.5 w-full overflow-hidden rounded-lg ring-accent group-highlighted:ring-3"
				>
					<View className="absolute inset-x-0 bottom-0 flex-row items-end bg-linear-to-t from-slate-950/95 from-30% to-transparent px-2 pt-7 pb-2">
						{characterImage && image && (
							<Image
								src={image}
								quality="low"
								alt=""
								contentPosition={{ top: "15%", left: "50%" }}
								className="mr-2 h-14.5 w-11 rounded-sm border-2 border-slate-50/85"
							/>
						)}
						<View className="min-w-0 flex-1">
							<P
								numberOfLines={2}
								adjustsFontSizeToFit
								minimumFontScale={0.75}
								className="text-sm font-medium text-slate-200 dark:text-slate-200 group-highlighted:text-slate-50"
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
				</ImageBackground>
			</Animated.View>
		</Link>
	);
};

CastCard.Loader = () => (
	<View className="w-37.5 p-1">
		<View className="h-57.5 w-full justify-end overflow-hidden rounded-lg bg-slate-50/10 px-2 pb-2">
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

export const CastRow = ({
	kind,
	slug,
	onFocus,
}: {
	kind: "serie" | "movie";
	slug: string;
	onFocus: () => void;
}) => {
	const { t } = useTranslation();

	return (
		<CardRow
			query={Staff.query(kind, slug)}
			layout={{ ...ItemGrid.layout, layout: "horizontal" }}
			Empty={<EmptyView message={t("show.staff-none")} className="py-6" />}
			Render={({ item }) => (
				<CastCard
					href={`/staff/${item.staff!.slug}`}
					name={item.staff!.name}
					subtitle={
						item.character
							? t("show.staff-as", { character: item.character.name })
							: t(`show.staff-kind.${item.kind}`)
					}
					image={item.staff!.image}
					characterImage={item.character?.image ?? null}
					onFocus={onFocus}
				/>
			)}
			Loader={CastCard.Loader}
		/>
	);
};
