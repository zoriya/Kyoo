import AddCircle from "@material-symbols/svg-400/rounded/add_circle.svg";
import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import ThumbUp from "@material-symbols/svg-400/rounded/thumb_up.svg";
import { useRouter } from "expo-router";
import { type ComponentProps, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	type PressableProps,
	useWindowDimensions,
	View,
} from "react-native";
import Animated from "react-native-reanimated";
import { type Layout, useMutation } from "~/data";
import type { KImage, ShowRequest, WatchStatusV } from "~/models";
import {
	Button,
	IconFab,
	Link,
	P,
	Poster,
	PosterBackground,
	PressableFeedback,
	rem,
	Skeleton,
	SubP,
	tooltip,
	useBreakpointMap,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { DownloadedBadge } from "~/ui/downloads/button";
import { statusIcons } from "~/ui/requests";
import { cn } from "~/utils";
import { ShowContext } from "./context-menus";
import { ItemWatchStatus } from "./item-helpers";
import { WatchListInfo } from "./watchlist-info";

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
	playHref,
	slug,
	name,
	kind,
	subtitle,
	poster,
	watchStatus,
	watchPercent,
	availableCount,
	seasonsCount,
	seenCount,
	isAvailable = true,
	request,
	horizontal = false,
	onFocus,
	className,
	...props
}: {
	id: string;
	href: string;
	playHref?: string | null;
	slug: string;
	name: string;
	subtitle: string | null;
	poster: KImage | null;
	watchStatus: WatchStatusV | null;
	watchPercent: number | null;
	kind: "movie" | "serie" | "collection";
	availableCount?: number | null;
	seasonsCount?: number | null;
	seenCount?: number | null;
	isAvailable?: boolean;
	request?: ShowRequest | null;
	horizontal?: boolean;
	onFocus?: () => void;
	className?: string;
}) => {
	const { t } = useTranslation();
	const router = useRouter();
	const account = useAccount();
	const [moreOpened, setMoreOpened] = useState(false);
	const [focused, setFocused] = useState(false);
	// a recycled list keeps the focus on a card that now shows another item
	useEffect(() => {
		if (focused) onFocus?.();
	}, [focused, onFocus]);

	return (
		<Link
			href={moreOpened ? undefined : href}
			onLongPress={() => setMoreOpened(true)}
			onFocus={() => {
				setFocused(true);
			}}
			onBlur={() => setFocused(false)}
			// the poster has its own ripple, the title shouldn't flash
			android_ripple={undefined}
			className={cn(
				"group p-1 outline-0",
				horizontal && "h-full w-36 md:w-52 tv:w-32",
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
					className={cn(
						"w-full rounded-[10px] shadow-lg shadow-black/30",
						"ring-highlight transition-shadow duration-150 group-highlighted:ring-3",
						!isAvailable && "grayscale",
					)}
				>
					{Platform.OS === "android" && !Platform.isTV && (
						<PressableFeedback
							onPress={() => !moreOpened && router.push(href)}
							onLongPress={() => setMoreOpened(true)}
							className="absolute inset-0 z-10"
						/>
					)}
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
					{Platform.OS !== "web" && moreOpened && (
						<ShowContext
							id={id}
							kind={kind}
							slug={slug}
							name={name}
							isOpen={moreOpened}
							setOpen={setMoreOpened}
							className="native:hidden"
						/>
					)}
				</PosterBackground>
				{Platform.OS === "web" && (
					<View
						className={cn(
							"absolute inset-x-0 bottom-0 flex-row items-end gap-1.5 rounded-b-[10px] px-2 pt-10 pb-2",
							"bg-linear-to-b from-transparent to-gray-950/90",
							"opacity-0 transition-opacity duration-150 max-md:hidden native:hidden group-highlighted:opacity-100",
							moreOpened && "opacity-100",
						)}
					>
						{kind !== "collection" && playHref && (
							<IconFab
								// a link would nest an <a> in the card's one
								onPress={(e) => {
									e.preventDefault();
									router.push(playHref);
								}}
								icon={PlayArrow}
								className="h-10 w-10"
								iconClassName="fill-slate-50 dark:fill-slate-50"
								{...tooltip(t("show.play"))}
							/>
						)}
						{kind !== "collection" && !isAvailable && request !== undefined && (
							<RequestFab
								kind={kind}
								slug={slug}
								seasonsCount={seasonsCount}
								request={request}
								className="h-10 w-10"
								iconClassName="fill-slate-50 dark:fill-slate-50"
							/>
						)}
						<View className="flex-1" />
						{kind !== "collection" && account && (
							<WatchListInfo
								id={id}
								kind={kind}
								slug={slug}
								status={watchStatus}
								className="bg-slate-50/15 highlighted:bg-slate-50/30"
								iconClassName="fill-slate-50 dark:fill-slate-50"
							/>
						)}
						<ShowContext
							id={id}
							kind={kind}
							slug={slug}
							name={name}
							showWatchlist={false}
							isOpen={moreOpened}
							setOpen={setMoreOpened}
							className="bg-slate-50/15 highlighted:bg-slate-50/30"
							iconClassName="fill-slate-50 dark:fill-slate-50"
							horizontal
						/>
					</View>
				)}
			</Animated.View>
			<View
				className="mt-2.5 w-full"
				style={{
					transform: [{ translateY: Platform.isTV && focused ? 6 : 0 }],
				}}
			>
				<P
					numberOfLines={2}
					className={cn(
						"text-sm leading-5 font-semibold text-slate-900 transition-colors max-md:text-[13px] dark:text-slate-100",
						"not-tv:group-highlighted:text-link!",
						"tv:group-highlighted:text-slate-50 tv:dark:group-highlighted:text-slate-50",
						!isAvailable && "text-slate-600 dark:text-slate-300",
					)}
				>
					{name}
				</P>
				{(subtitle || !isAvailable) && (
					<SubP numberOfLines={1} className="mt-0.5 text-xs">
						{[subtitle, !isAvailable && t("show.notAvailable")]
							.filter((x) => x)
							.join(" · ")}
					</SubP>
				)}
			</View>
		</Link>
	);
};

export const RequestFab = ({
	kind,
	slug,
	seasonsCount,
	request,
	Trigger = IconFab,
	className,
	...props
}: {
	kind: "movie" | "serie";
	slug: string;
	seasonsCount?: number | null;
	request: ShowRequest | null;
	Trigger?: typeof IconFab | typeof Button;
} & Omit<
	Partial<ComponentProps<typeof Button<PressableProps>>>,
	"icon" | "text" | "onPress"
>) => {
	const { t } = useTranslation();
	const router = useRouter();
	const account = useAccount();
	const { mutate, isPending } = useMutation((method: "POST" | "DELETE") => ({
		method,
		path: ["api", `${kind}s`, slug, "requests"],
		body: method === "POST" ? {} : undefined,
	}));

	if (!account?.claims.permissions.includes("requests.create")) return null;

	const req = request?.items.find((x) => x.mine) ?? request?.items[0];
	const multi = kind === "serie" && (seasonsCount ?? 0) > 1;
	// fabs have no room for a split, they open the seasons picker
	const picker = multi && Trigger === IconFab;
	const disabled = !picker && (isPending || req?.status === "denied");
	const text = picker
		? req?.mine
			? t("requests.requested")
			: t("requests.request")
		: req?.mine
			? t(`requests.status.${req.status}`)
			: req
				? t("requests.upvote")
				: t("requests.request");
	return (
		<Trigger
			onPress={(e) => {
				e?.preventDefault();
				if (picker) router.push(`/series/${slug}/request`);
				else mutate(req?.mine ? "DELETE" : "POST");
			}}
			icon={
				req?.mine
					? statusIcons[req.status]
					: req && !picker
						? ThumbUp
						: AddCircle
			}
			disabled={disabled}
			className={cn(Trigger === IconFab && disabled && "opacity-50", className)}
			{...(Trigger === Button && {
				text,
				split: multi && {
					icon: ExpandMore,
					label: t("requests.pickSeasons"),
					onPress: () => router.push(`/series/${slug}/request`),
				},
			})}
			{...tooltip(
				!picker && req?.mine && req.status !== "denied"
					? t("requests.cancel")
					: text,
			)}
			{...props}
		/>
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
			className={cn("w-full p-1", horizontal && "h-full w-36 md:w-52 tv:w-32")}
			{...props}
		>
			<Poster.Loader className="w-full rounded-[10px]" />
			<Skeleton className="mt-2.5" />
			<Skeleton className="w-1/2" />
		</View>
	);
};

ItemGrid.layout = {
	size: { xs: rem(36), md: rem(52) },
	numColumns: { xs: 3, sm: 4, md: 5, lg: 6, xl: 7 },
	gap: { xs: rem(2), md: rem(3.5) },
	layout: "grid",
} satisfies Layout;

// fit as many columns as cards the size of the home's rows
export const useItemGridLayout = (padding: number) => {
	const { width } = useWindowDimensions();
	const { size, gap } = useBreakpointMap(ItemGrid.layout);
	return {
		...ItemGrid.layout,
		numColumns: Math.max(
			3,
			Math.round((width - 2 * padding + gap) / (size + gap)),
		),
	};
};
