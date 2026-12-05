import type { TFunction } from "i18next";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
	css,
	cubicBezier,
	Easing,
	Keyframe,
} from "react-native-reanimated";
import { entryDisplayNumber } from "~/components/entries";
import type { Entry, KImage, Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { Icon, Image, P } from "~/primitives";
import { useIsImageReady } from "~/primitives/image/ready";
import { cn, getDisplayDate } from "~/utils";

export type HeroItem = {
	id: string;
	name: string;
	logo: KImage | null;
	thumbnail: KImage | null;
	subtitle: string | null;
	tagline: string | null;
	description: string | null;
};

export const textOut = new Keyframe({
	0: { opacity: 1, transform: [{ translateY: 0 }] },
	100: {
		opacity: 0,
		transform: [{ translateY: -6 }],
		easing: Easing.bezier(0.42, 0, 1, 1),
	},
}).duration(140);
// css animations instead of entering keyframes: their opacity/transform are
// applied directly on the native view instead of committing the whole tree
// on each frame
const rise = css.keyframes({
	from: { opacity: 0, transform: [{ translateY: 14 }] },
	to: { opacity: 1, transform: [{ translateY: 0 }] },
});
export const [riseTitle, riseMeta, riseTagline, riseDescription] = [
	80, 130, 180, 230,
].map((delay) => ({
	// the animation only starts on the next frame, hide the first one
	opacity: 0,
	animationName: rise,
	animationDuration: 380,
	animationDelay: delay,
	animationTimingFunction: cubicBezier(0.16, 1, 0.3, 1),
	animationFillMode: "both" as const,
}));

export const HeroChip = ({
	text,
	icon,
	image,
	className,
	textClassName,
	iconClassName,
}: {
	text: string;
	icon?: ComponentProps<typeof Icon>["icon"];
	image?: KImage | null;
	className?: string;
	textClassName?: string;
	iconClassName?: string;
}) => (
	<View
		className={cn(
			"mb-2.5 flex-row items-center self-start rounded-full bg-slate-50/15 py-1 pr-3 pl-2",
			!icon && !image && "pl-3",
			className,
		)}
	>
		{image ? (
			<Image
				src={image}
				quality="low"
				alt=""
				contentPosition={{ top: "15%", left: "50%" }}
				className="-my-0.5 mr-1.5 -ml-1 h-5 w-5 rounded-full"
			/>
		) : (
			icon && (
				<Icon
					icon={icon}
					className={cn(
						"mr-1.5 h-4 w-4 fill-slate-50 dark:fill-slate-50",
						iconClassName,
					)}
				/>
			)
		)}
		<P
			numberOfLines={1}
			className={cn(
				"shrink font-headers text-xs font-semibold tracking-widest text-slate-50 uppercase dark:text-slate-50",
				textClassName,
			)}
		>
			{text}
		</P>
	</View>
);

export const HeroTitle = ({
	name,
	logo,
	logoClassName,
	logoPosition = "left bottom",
	nameClassName,
	textClassName,
	fill = false,
}: {
	name: string;
	logo: KImage | null;
	logoClassName: string;
	logoPosition?: ComponentProps<typeof Image>["contentPosition"];
	nameClassName: string;
	textClassName: string;
	fill?: boolean;
}) => {
	const logoReady = useIsImageReady(logo);
	const [status, setStatus] = useState<
		"loading" | "late" | "loaded" | "failed"
	>(logo ? "loading" : "failed");
	const late = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => {
		late.current = setTimeout(
			() => setStatus((x) => (x === "loading" ? "late" : x)),
			350,
		);
		return () => clearTimeout(late.current);
	}, []);
	const [box, setBox] = useState<{ width: number; height: number }>();
	const [ratio, setRatio] = useState<number>();
	const [nameHeight, setNameHeight] = useState(0);

	return (
		<View
			className={cn(fill && "flex-1")}
			style={
				fill
					? undefined
					: {
							height:
								status === "loaded" && box && ratio
									? Math.min(box.height, box.width * ratio)
									: nameHeight,
						}
			}
		>
			{logo && logoReady && status !== "failed" && (
				<Animated.View
					onLayout={fill ? undefined : (e) => setBox(e.nativeEvent.layout)}
					className={logoClassName}
					style={{
						opacity: status === "loaded" ? 1 : 0,
						transitionProperty: "opacity",
						transitionDuration: "240ms",
					}}
				>
					<Image
						src={logo}
						quality="medium"
						alt={name}
						contentFit="contain"
						contentPosition={logoPosition}
						placeholder={null}
						onLoad={(e) => {
							clearTimeout(late.current);
							if (!fill) setRatio(e.source.height / e.source.width);
							setStatus("loaded");
						}}
						onError={() => {
							clearTimeout(late.current);
							setStatus("failed");
						}}
						className="h-full w-full rounded-none bg-transparent"
					/>
				</Animated.View>
			)}
			<Animated.View
				onLayout={
					fill ? undefined : (e) => setNameHeight(e.nativeEvent.layout.height)
				}
				className={nameClassName}
				style={{
					opacity: status === "late" || status === "failed" ? 1 : 0,
					transitionProperty: "opacity",
					transitionDuration: "240ms",
				}}
			>
				<P
					role="heading"
					aria-level={1}
					numberOfLines={2}
					className={cn(
						"font-headers font-bold text-slate-50 dark:text-slate-50",
						textClassName,
					)}
				>
					{name}
				</P>
			</Animated.View>
		</View>
	);
};

export const HeroDetails = (item: HeroItem) => (
	<Animated.View
		key={item.id}
		exiting={textOut}
		className="absolute top-12 left-10 w-150"
	>
		<Animated.View style={riseTitle} className="h-26 justify-end">
			<HeroTitle
				name={item.name}
				logo={item.logo}
				logoClassName="absolute bottom-0 left-0 h-26 w-95"
				nameClassName="absolute inset-x-0 bottom-0"
				textClassName="text-5xl"
				fill
			/>
		</Animated.View>
		{item.subtitle && (
			<Animated.View style={riseMeta}>
				<P
					numberOfLines={1}
					className="mt-3.5 font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
				>
					{item.subtitle}
				</P>
			</Animated.View>
		)}
		{item.tagline && (
			<Animated.View style={riseTagline}>
				<P
					numberOfLines={1}
					className="mt-1.5 text-slate-300 italic dark:text-slate-300"
				>
					{item.tagline}
				</P>
			</Animated.View>
		)}
		<Animated.View style={riseDescription}>
			<P
				numberOfLines={3}
				className="mt-2 text-xl text-slate-300 dark:text-slate-300"
			>
				{item.description}
			</P>
		</Animated.View>
	</Animated.View>
);

export const showHero = (
	show: Show,
	preferOriginal: PreferOriginal,
	t: TFunction,
): HeroItem => {
	const images = showImages(show, preferOriginal);
	return {
		id: show.id,
		name: show.name,
		logo: images.logo,
		thumbnail: show.backdrop ?? images.thumbnail,
		subtitle:
			show.kind !== "collection"
				? [
						getDisplayDate(show),
						...show.genres.slice(0, 2).map((x) => t(`genres.${x}`)),
					]
						.filter((x) => x)
						.join(" · ")
				: null,
		tagline: show.tagline,
		description: show.description,
	};
};

export const entryHero = (
	entry: Entry,
	preferOriginal: PreferOriginal,
): HeroItem => {
	const images = entry.show && showImages(entry.show, preferOriginal);
	return {
		id: entry.id,
		name: entry.show?.name ?? entry.name ?? "",
		logo: images?.logo ?? null,
		thumbnail:
			entry.show?.backdrop ?? images?.thumbnail ?? entry.thumbnail ?? null,
		subtitle:
			entry.kind === "movie"
				? null
				: [entryDisplayNumber(entry), entry.name].filter((x) => x).join(" · "),
		tagline: entry.kind === "movie" ? entry.tagline : null,
		description: entry.description ?? entry.show?.description ?? null,
	};
};
