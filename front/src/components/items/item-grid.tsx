import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import Animated from "react-native-reanimated";
import type { Layout } from "~/data";
import type { KImage, WatchStatusV } from "~/models";
import {
	Link,
	P,
	Poster,
	PosterBackground,
	rem,
	Skeleton,
	SubP,
	useHighlighted,
} from "~/primitives";
import { DownloadedBadge } from "~/ui/downloads/button";
import { cn } from "~/utils";
import { ShowContext } from "./context-menus";
import { ItemWatchStatus } from "./item-helpers";

export const ItemProgress = ({ watchPercent }: { watchPercent: number }) => {
	if (!watchPercent || watchPercent < 5) return null;
	return (
		<View className="absolute inset-x-0 bottom-0 h-6 bg-linear-to-t from-black/70 to-transparent">
			<View className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-white/28">
				<View
					className="h-full rounded-full bg-accent"
					style={{ width: `${watchPercent}%` }}
				/>
			</View>
		</View>
	);
};

export const ItemGrid = ({
	id,
	href,
	slug,
	name,
	kind,
	subtitle,
	poster,
	watchStatus,
	watchPercent,
	availableCount,
	seenCount,
	horizontal = false,
	onFocus,
	className,
	...props
}: {
	id: string;
	href: string;
	slug: string;
	name: string;
	subtitle: string | null;
	poster: KImage | null;
	watchStatus: WatchStatusV | null;
	watchPercent: number | null;
	kind: "movie" | "serie" | "collection";
	availableCount?: number | null;
	seenCount?: number | null;
	horizontal?: boolean;
	onFocus?: () => void;
	className?: string;
}) => {
	const [moreOpened, setMoreOpened] = useState(false);
	const [focused, setFocused] = useState(false);
	const [highlighted, highlight] = useHighlighted();
	// a recycled list keeps the focus on a card that now shows another item
	useEffect(() => {
		if (focused) onFocus?.();
	}, [focused, onFocus]);
	// the focused card overflows its texture, wait for it to shrink back
	const [layered, setLayered] = useState(true);
	useEffect(() => {
		if (focused) return;
		const timeout = setTimeout(() => setLayered(true), 180);
		return () => clearTimeout(timeout);
	}, [focused]);

	return (
		<Link
			href={moreOpened ? undefined : href}
			onLongPress={() => setMoreOpened(true)}
			{...highlight}
			onFocus={() => {
				setFocused(true);
				setLayered(false);
				highlight.onFocus();
			}}
			onBlur={(e) => {
				setFocused(false);
				highlight.onBlur(e);
			}}
			{...(Platform.isTV && { android_ripple: undefined })}
			renderToHardwareTextureAndroid={Platform.isTV && layered}
			className={cn(
				"group items-center p-1 outline-0",
				horizontal && "h-full w-50 tv:w-32",
				className,
			)}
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
				<PosterBackground
					src={poster}
					quality="low"
					className="w-full ring-accent group-highlighted:ring-3"
				>
					<ItemWatchStatus
						watchStatus={watchStatus}
						availableCount={availableCount}
						seenCount={seenCount}
					/>
					{kind === "movie" &&
						!!watchPercent &&
						watchStatus !== "completed" && (
							<ItemProgress watchPercent={watchPercent} />
						)}
					<DownloadedBadge showId={id} className="right-0 bottom-0 m-1.5" />
					{(moreOpened || (highlighted && Platform.OS === "web")) && (
						<ShowContext
							id={id}
							kind={kind}
							slug={slug}
							name={name}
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
				</PosterBackground>
			</Animated.View>
			{/* the caption makes room for the scaled up card */}
			<Animated.View
				className="w-full items-center"
				style={{
					transform: [{ translateY: Platform.isTV && focused ? 6 : 0 }],
					transitionProperty: "transform",
					transitionDuration: "160ms",
				}}
			>
				<P
					numberOfLines={subtitle ? 1 : 2}
					className="text-center tv:group-highlighted:text-slate-50 tv:dark:group-highlighted:text-slate-50 not-tv:group-highlighted:underline"
				>
					{name}
				</P>
				{subtitle && <SubP className="text-center">{subtitle}</SubP>}
			</Animated.View>
		</Link>
	);
};

ItemGrid.Loader = ({
	horizontal = false,
	...props
}: {
	horizontal?: boolean;
}) => {
	return (
		<View
			className={cn(
				"w-full items-center p-1",
				horizontal && "h-full w-50 tv:w-32",
			)}
			{...props}
		>
			<Poster.Loader className="w-full" />
			<Skeleton />
			<Skeleton className="w-1/2" />
		</View>
	);
};

ItemGrid.layout = {
	size: rem(50),
	numColumns: { xs: 3, sm: 4, md: 5, lg: 6, xl: 8 },
	gap: { xs: rem(1), md: rem(2) },
	layout: "grid",
} satisfies Layout;
