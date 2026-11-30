import { converter } from "culori";
import { useIsFocused } from "expo-router/react-navigation";
import type { TFunction } from "i18next";
import {
	type ComponentProps,
	type ComponentType,
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import Animated, {
	Easing,
	Keyframe,
	LinearTransition,
	withTiming,
} from "react-native-reanimated";
import { entryDisplayNumber } from "~/components/entries";
import type { Entry, KImage, Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { Image, ImageBackground, P, rem } from "~/primitives";
import { useIsImageReady } from "~/primitives/image/ready";
import { cn, getDisplayDate } from "~/utils";
import { railTint } from "../navbar-tv";

export type HeroItem = {
	id: string;
	name: string;
	logo: KImage | null;
	thumbnail: KImage | null;
	subtitle: string | null;
	tagline: string | null;
	description: string | null;
};

const HeroContext = createContext<
	(
		item: { id: string; thumbnail: KImage | null },
		opts?: { header?: boolean },
	) => void
>(() => {});

export const useSetHero = () => useContext(HeroContext);

const toHsl = converter("hsl");
const toRgb = converter("rgb");
const base83 =
	"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";
// chars 2 to 5 of a blurhash are the average color of the image. keep its hue
const tint = (hash: string | undefined, light = 0.15) => {
	const avg = hash
		? [...hash.slice(2, 6)].reduce((acc, c) => acc * 83 + base83.indexOf(c), 0)
		: null;
	const hsl =
		avg !== null ? toHsl(`#${avg.toString(16).padStart(6, "0")}`) : null;
	const { r, g, b } = toRgb({
		mode: "hsl",
		h: hsl?.h ?? 240,
		s: Math.min(1, (hsl?.s ?? 0.2) * 1.25),
		l: light,
	});
	return [r, g, b].map((x) => Math.round(x * 255));
};

const textOut = new Keyframe({
	0: { opacity: 1, transform: [{ translateY: 0 }] },
	100: {
		opacity: 0,
		transform: [{ translateY: -6 }],
		easing: Easing.bezier(0.42, 0, 1, 1),
	},
}).duration(140);
const [riseTitle, riseMeta, riseTagline, riseDescription] = [
	80, 130, 180, 230,
].map((delay) =>
	new Keyframe({
		0: { opacity: 0, transform: [{ translateY: 14 }] },
		100: {
			opacity: 1,
			transform: [{ translateY: 0 }],
			easing: Easing.bezier(0.16, 1, 0.3, 1),
		},
	})
		.duration(380)
		.delay(delay),
);

const backdropIn = new Keyframe({
	0: { opacity: 0 },
	100: { opacity: 1, easing: Easing.bezier(0.33, 0, 0.2, 1) },
}).duration(520);

const slide = LinearTransition.duration(380).easing(
	Easing.bezier(0.25, 0.8, 0.25, 1),
);

export const HeroTitle = ({
	name,
	logo,
	logoClassName,
	nameClassName,
	textClassName,
}: {
	name: string;
	logo: KImage | null;
	logoClassName: string;
	nameClassName: string;
	textClassName: string;
}) => {
	const logoReady = useIsImageReady(logo);
	const [status, setStatus] = useState<
		"loading" | "late" | "loaded" | "failed"
	>(logo ? "loading" : "failed");
	useEffect(() => {
		const timeout = setTimeout(
			() => setStatus((x) => (x === "loading" ? "late" : x)),
			350,
		);
		return () => clearTimeout(timeout);
	}, []);
	const [box, setBox] = useState<{ width: number; height: number }>();
	const [ratio, setRatio] = useState<number>();
	const [nameHeight, setNameHeight] = useState(0);

	return (
		<View
			style={{
				height:
					status === "loaded" && box && ratio
						? Math.min(box.height, box.width * ratio)
						: nameHeight,
			}}
		>
			{logo && logoReady && status !== "failed" && (
				<Animated.View
					onLayout={(e) => setBox(e.nativeEvent.layout)}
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
						contentPosition="left bottom"
						placeholder={null}
						onLoad={(e) => {
							setRatio(e.source.height / e.source.width);
							setStatus("loaded");
						}}
						onError={() => setStatus("failed")}
						className="h-full w-full rounded-none bg-transparent"
					/>
				</Animated.View>
			)}
			<Animated.View
				onLayout={(e) => setNameHeight(e.nativeEvent.layout.height)}
				className={nameClassName}
				style={{
					opacity: status === "late" || status === "failed" ? 1 : 0,
					transitionProperty: "opacity",
					transitionDuration: "240ms",
				}}
			>
				<P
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
		<Animated.View entering={riseTitle} className="h-26 justify-end">
			<HeroTitle
				name={item.name}
				logo={item.logo}
				logoClassName="absolute bottom-0 left-0 h-26 w-95"
				nameClassName="absolute inset-x-0 bottom-0"
				textClassName="text-5xl"
			/>
		</Animated.View>
		{item.subtitle && (
			<Animated.View entering={riseMeta}>
				<P
					numberOfLines={1}
					className="mt-3.5 font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
				>
					{item.subtitle}
				</P>
			</Animated.View>
		)}
		{item.tagline && (
			<Animated.View entering={riseTagline}>
				<P
					numberOfLines={1}
					className="mt-1.5 text-slate-300 italic dark:text-slate-300"
				>
					{item.tagline}
				</P>
			</Animated.View>
		)}
		<Animated.View entering={riseDescription}>
			<P
				numberOfLines={3}
				className="mt-2 text-xl text-slate-300 dark:text-slate-300"
			>
				{item.description}
			</P>
		</Animated.View>
	</Animated.View>
);

// rows vanish smoothly at the top of their window instead of being cut
export const fadeHeight = rem(4);

export const TvHero = <T extends { id: string; thumbnail: KImage | null }>({
	children,
	...props
}: ComponentProps<typeof Hero<T>>) => {
	if (!Platform.isTV) return children;
	return <Hero {...props}>{children}</Hero>;
};

const Hero = <T extends { id: string; thumbnail: KImage | null }>({
	children,
	header,
	initial,
	Item,
	headerClassName = "h-148",
	rail = true,
}: {
	children: ReactNode;
	header?: ReactNode;
	initial?: T | null;
	Item: ComponentType<T>;
	headerClassName?: string;
	rail?: boolean;
}) => {
	const { height } = useWindowDimensions();
	const [onHeader, setOnHeader] = useState(true);
	const headerRef = useRef(true);
	const showHeader = onHeader && !!header;
	const [layers, setLayers] = useState<{
		prev?: { key: number; item: T };
		current?: { key: number; item: T };
	}>({});
	const item = layers.current?.item ?? initial ?? null;
	const lastKey = useRef(0);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const set = useCallback((next: T, opts?: { header?: boolean }) => {
		clearTimeout(timer.current);
		const modeChange = !!opts?.header !== headerRef.current;
		if (modeChange) {
			headerRef.current = !!opts?.header;
			setOnHeader(headerRef.current);
		}
		const show = () => {
			const key = lastKey.current++;
			setLayers((l) => {
				if (l.current?.item.id === next.id) return l;
				// same backdrop (eg. episodes of a show): keep the layer, a second view
				// loading the same image blanks the first one for a moment
				if (l.current && l.current.item.thumbnail?.id === next.thumbnail?.id)
					return { ...l, current: { key: l.current.key, item: next } };
				return { prev: l.current, current: { key, item: next } };
			});
		};
		if (modeChange) show();
		else timer.current = setTimeout(show, 180);
	}, []);
	useEffect(() => () => clearTimeout(timer.current), []);

	const [r, g, b] = tint(item?.thumbnail?.blurhash);
	const focused = useIsFocused();
	useEffect(() => {
		if (!focused) {
			railTint.value = null;
			return;
		}
		const c = tint(item?.thumbnail?.blurhash, 0.1);
		railTint.value = railTint.value ? withTiming(c, { duration: 600 }) : c;
	}, [focused, item?.thumbnail?.blurhash]);
	useEffect(
		() => () => {
			railTint.value = null;
		},
		[],
	);

	return (
		<HeroContext.Provider
			value={
				set as (
					item: { id: string; thumbnail: KImage | null },
					opts?: { header?: boolean },
				) => void
			}
		>
			<Animated.View
				className={cn("flex-1", rail && "-ml-18")}
				style={{
					backgroundColor: `rgb(${r}, ${g}, ${b})`,
					transitionProperty: "backgroundColor",
					transitionDuration: "600ms",
				}}
			>
				{/* the initial item stands in until two items were shown */}
				{(layers.current
					? [
							layers.prev ?? (initial && { key: -1, item: initial }),
							layers.current,
						]
					: [initial && { key: -1, item: initial }]
				).map((layer) => {
					if (!layer) return null;
					const { key, item } = layer;
					// rn has no mask-image: fade the backdrop into the base color
					// with overlays of that color. many stops along a smoothstep so the
					// fade has no visible start or end.
					const [r, g, b] = tint(item.thumbnail?.blurhash);
					const fade = (from: number, to: number) =>
						[...Array(11)]
							.map((_, i) => {
								const t = i / 10;
								const alpha = 1 - t * t * (3 - 2 * t);
								return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)}) ${from + (to - from) * t}%`;
							})
							.join(", ");
					return (
						<Animated.View
							key={key}
							entering={backdropIn}
							className="absolute inset-0"
							style={
								!item.thumbnail && { backgroundColor: `rgb(${r}, ${g}, ${b})` }
							}
						>
							{item.thumbnail && (
								<ImageBackground
									src={item.thumbnail}
									quality="high"
									alt=""
									contentPosition={{ left: "70%", top: "25%" }}
									// a blurhash shows up as an extra, flat picture between the old and new
									placeholder={null}
									transition={{ duration: 500, effect: "cross-dissolve" }}
									className="flex-1 bg-transparent"
								>
									{null}
								</ImageBackground>
							)}
							<View
								className="absolute inset-0"
								style={{
									backgroundImage: `linear-gradient(to right, ${fade(0, 80)}), linear-gradient(to top, ${fade(14, 80)})`,
								}}
							/>
						</Animated.View>
					);
				})}
				<View
					className="absolute inset-0"
					style={{
						backgroundImage:
							"linear-gradient(to right, rgba(0, 0, 0, 0.55) 0%, rgba(0, 0, 0, 0.45) 45%, rgba(0, 0, 0, 0) 80%)",
					}}
				/>
				<Animated.View
					layout={slide}
					// the rail is drawn over the page, keep the content out of it
					className={cn(showHeader ? headerClassName : "h-80", rail && "ml-18")}
				>
					{!showHeader && item && <Item {...item} />}
					{header && (
						<Animated.View
							layout={slide}
							className={cn(
								"absolute left-10 w-150",
								showHeader ? "bottom-14" : "bottom-0",
							)}
							style={{
								opacity: showHeader ? 1 : 0,
								transitionProperty: "opacity",
								transitionDuration: showHeader ? "380ms" : "140ms",
								transitionDelay: showHeader ? "120ms" : "0ms",
							}}
						>
							{header}
						</Animated.View>
					)}
				</Animated.View>
				<Animated.View
					layout={slide}
					// not flex-1: when the hero grows, the rows are pushed down instead of
					// being cropped before sliding
					className={cn("shrink-0", rail && "pl-18")}
					style={{ height: height - rem(80) }}
				>
					{children}
				</Animated.View>
			</Animated.View>
		</HeroContext.Provider>
	);
};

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
