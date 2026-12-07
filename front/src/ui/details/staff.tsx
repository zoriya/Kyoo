import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import Animated from "react-native-reanimated";
import { type GridLayout, InfiniteGrid, type QueryIdentifier } from "~/data";
import { type KImage, Role } from "~/models";
import { H2, Image, Link, P, PosterBackground, Skeleton } from "~/primitives";
import { cn } from "~/utils";
import { EmptyView } from "../empty-view";

export const CharacterCard = ({
	href,
	name,
	subtitle,
	image,
	badge,
	horizontal = false,
	onFocus,
}: {
	href: string;
	name: string;
	subtitle: string;
	image: KImage | null;
	badge: KImage | null;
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
					className="w-full rounded-lg ring-accent group-highlighted:ring-3"
				>
					<View className="absolute inset-x-0 bottom-0 flex-row items-end bg-linear-to-t from-slate-950/95 from-30% to-transparent px-2 pt-7 pb-2">
						{badge && (
							<Image
								src={badge}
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

CharacterCard.Loader = ({ horizontal = false }: { horizontal?: boolean }) => (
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

export const Staff = ({
	kind,
	slug,
	layout,
}: {
	kind: "serie" | "movie";
	slug: string;
	layout: GridLayout;
}) => {
	const { t } = useTranslation();

	return (
		<InfiniteGrid
			query={Staff.query(kind, slug)}
			layout={layout}
			Header={({ controls }) => (
				<View className="mb-3 flex-row items-center justify-between">
					<H2>{t("show.staff")}</H2>
					{controls}
				</View>
			)}
			Empty={<EmptyView message={t("show.staff-none")} />}
			Render={({ item }) => (
				<CharacterCard
					href={`/staff/${item.staff!.slug}`}
					name={item.staff!.name}
					subtitle={
						item.character
							? t("show.staff-as", {
									character: item.character.name,
								})
							: t(`show.staff-kind.${item.kind}`)
					}
					image={item.character?.image ?? item.staff!.image}
					badge={item.character?.image ? item.staff!.image : null}
				/>
			)}
			Loader={() => <CharacterCard.Loader />}
		/>
	);
};

Staff.layout = {
	numColumns: { xs: 2, sm: 3, md: 4, lg: 5, xl: 7 },
	numLines: 2,
	gap: { xs: 8, lg: 12 },
} satisfies GridLayout;

Staff.query = (
	kind: "serie" | "movie",
	slug: string,
): QueryIdentifier<Role> => ({
	path: ["api", `${kind}s`, slug, "staff"],
	schema: Role,
	infinite: true,
});
