import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import CloudOff from "@material-symbols/svg-400/rounded/videocam_off.svg";
import { useRouter } from "expo-router";
import { type Ref, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	type NativeSyntheticEvent,
	Platform,
	type TargetedEvent,
	View,
	type ViewInstance,
} from "react-native";
import Animated from "react-native-reanimated";
import type { Layout } from "~/data";
import type { Entry, KImage } from "~/models";
import {
	Icon,
	Image,
	Link,
	P,
	PressableFeedback,
	rem,
	Skeleton,
	SubP,
	ThumbnailBackground,
	useHighlighted,
} from "~/primitives";
import { DownloadedBadge } from "~/ui/downloads/button";
import { cn, displayRuntime } from "~/utils";
import { EntryContext } from "../items/context-menus";
import { ItemProgress } from "../items/item-grid";

export const EntryBox = ({
	id,
	kind,
	slug,
	serieSlug,
	name,
	number,
	description,
	runtime,
	thumbnail,
	href,
	watchedPercent,
	videos = [],
	badge,
	onSelectVideos,
	onPress,
	onFocus,
	className,
	...props
}: {
	id: string;
	kind: "movie" | "episode" | "special";
	slug: string;
	// if serie slug is null, disable "Go to serie" in the context menu
	serieSlug: string | null;
	name: string | null;
	number: string | null;
	description: string | null;
	runtime: number | null;
	href: string | null;
	thumbnail: KImage | null;
	watchedPercent: number;
	videos: Entry["videos"];
	badge: "movie" | "ova" | "special" | null;
	onSelectVideos: (download?: boolean) => void;
	onPress?: () => void;
	hasTVPreferredFocus?: boolean;
	onFocus?: (e: NativeSyntheticEvent<TargetedEvent>) => void;
	ref?: Ref<ViewInstance>;
	className?: string;
}) => {
	const [moreOpened, setMoreOpened] = useState(false);
	const [focused, setFocused] = useState(false);
	const [highlighted, highlight] = useHighlighted();
	const { t } = useTranslation();
	const router = useRouter();
	const right =
		runtime && watchedPercent > 0 && watchedPercent < 100
			? t("show.minLeft", {
					count: Math.round((runtime * (100 - watchedPercent)) / 100),
				})
			: displayRuntime(runtime);

	return (
		<Link
			href={moreOpened || videos.length > 1 || onPress ? undefined : href}
			onPress={videos.length > 1 ? () => onSelectVideos() : onPress}
			onLongPress={() => setMoreOpened(true)}
			// android can't focus disabled views
			disabled={false}
			{...highlight}
			onFocus={(e) => {
				setFocused(true);
				highlight.onFocus();
				onFocus?.(e);
			}}
			onBlur={(e) => {
				setFocused(false);
				highlight.onBlur(e);
			}}
			// the thumbnail has its own ripple, the text shouldn't flash
			android_ripple={undefined}
			className={cn("group w-82 p-1 outline-0 tv:w-72", className)}
			{...props}
		>
			<Animated.View
				className="w-full"
				style={{
					transform: [{ scale: Platform.isTV && focused ? 1.07 : 1 }],
					transitionProperty: "transform",
					transitionDuration: "160ms",
				}}
			>
				<View className="overflow-hidden rounded-[10px] ring-highlight transition-shadow duration-150 group-highlighted:ring-3">
					<ThumbnailBackground
						src={thumbnail}
						quality="low"
						alt=""
						className={cn(
							"aspect-video w-full rounded-[10px]",
							!videos.length && "grayscale",
						)}
					>
						{Platform.OS === "android" && !Platform.isTV && (
							<PressableFeedback
								onPress={() =>
									videos.length > 1
										? onSelectVideos()
										: !moreOpened && href && router.push(href)
								}
								onLongPress={() => setMoreOpened(true)}
								className="absolute inset-0 z-10"
							/>
						)}
						{watchedPercent >= 100 ? (
							<View className="absolute top-0 right-0 m-1.5 rounded-full bg-gray-950/70 p-1">
								<Icon
									icon={Check}
									className="h-4 w-4 fill-slate-50 dark:fill-slate-50"
								/>
							</View>
						) : (
							<ItemProgress watchPercent={watchedPercent} />
						)}
						{badge && (
							<View
								className={cn(
									"absolute top-0 left-0 m-1.5 rounded-full px-2 py-0.5",
									badge === "movie" ? "bg-accent" : "bg-gray-950/70",
								)}
							>
								<P className="font-headers text-xs font-semibold tracking-widest text-slate-50 uppercase dark:text-slate-50">
									{t(`show.badge.${badge}`)}
								</P>
							</View>
						)}
						{!videos.length && (
							<View className="absolute bottom-0 left-0 m-1.5 flex-row items-center gap-1 rounded-full bg-gray-950/70 px-2 py-0.5">
								<Icon
									icon={CloudOff}
									className="h-3 w-3 fill-slate-50 dark:fill-slate-50"
								/>
								<P className="text-xs font-semibold text-slate-50 dark:text-slate-50">
									{t("show.notAvailable")}
								</P>
							</View>
						)}
						<DownloadedBadge
							videoIds={videos.map((x) => x.id)}
							className="top-0 left-0 m-1"
						/>
						{(moreOpened || (highlighted && Platform.OS === "web")) && (
							<EntryContext
								id={id}
								kind={kind}
								slug={slug}
								serieSlug={serieSlug}
								videoSlug={videos.length === 1 ? videos[0].slug : null}
								onSelectVideos={videos.length > 1 ? onSelectVideos : undefined}
								name={
									kind === "movie" || !number
										? (name ?? t("show.episodeNoMetadata"))
										: `${name ?? t("show.episodeNoMetadata")} ${number}`
								}
								subtitle={description}
								thumbnail={thumbnail}
								href={href}
								watchedPercent={watchedPercent}
								isOpen={moreOpened}
								setOpen={setMoreOpened}
								className={cn(
									"absolute top-0 right-0 bg-gray-800/70 highlighted:bg-gray-800",
									"opacity-0 focus-visible:opacity-100 native:hidden group-highlighted:opacity-100",
									moreOpened && "opacity-100",
								)}
								iconClassName="fill-slate-200 dark:fill-slate-200"
							/>
						)}
					</ThumbnailBackground>
				</View>
			</Animated.View>
			<View
				className="mt-2.5 w-full tv:h-20"
				style={{
					transform: [{ translateY: Platform.isTV && focused ? 6 : 0 }],
				}}
			>
				<P
					numberOfLines={Platform.isTV ? 2 : 1}
					className={cn(
						"font-semibold text-slate-900 transition-colors dark:text-slate-100",
						"not-tv:group-highlighted:text-link!",
						"tv:group-highlighted:text-slate-50 tv:dark:group-highlighted:text-slate-50",
						!videos.length && "text-slate-600 dark:text-slate-300",
					)}
				>
					{name ?? t("show.episodeNoMetadata")}
				</P>
				<View className="mt-0.5 flex-row gap-2">
					{number && (
						<P className="text-sm font-medium text-slate-700 dark:text-slate-300">
							{number}
						</P>
					)}
					<SubP numberOfLines={1} className="flex-1">
						{description}
					</SubP>
					{right && <SubP>{right}</SubP>}
				</View>
			</View>
		</Link>
	);
};

EntryBox.Loader = (props: object) => {
	return (
		<View className="h-full w-82 p-1 tv:w-72" {...props}>
			<Image.Loader className="aspect-video w-full rounded-[10px]" />
			<Skeleton className="mt-2.5 w-1/2" />
			<Skeleton className="h-3 w-4/5" />
		</View>
	);
};

EntryBox.layout = {
	size: rem(82),
	numColumns: { xs: 3, sm: 4, md: 5, lg: 6, xl: 8 },
	gap: { xs: rem(2), md: rem(3.5) },
	layout: "grid",
} satisfies Layout;
