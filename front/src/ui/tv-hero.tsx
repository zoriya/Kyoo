import { converter } from "culori";
import { useIsFocused } from "expo-router/react-navigation";
import {
	type ComponentProps,
	type ComponentType,
	createContext,
	memo,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import Animated, {
	type CSSAnimationProperties,
	css,
	cubicBezier,
	Easing,
	LinearTransition,
} from "react-native-reanimated";
import type { KImage } from "~/models";
import { ImageBackground, placeholderBlurhash, rem } from "~/primitives";
import { cn } from "~/utils";
import { setHeroTint } from "./navbar-tv";

const HeroContext = createContext<
	(item: any, opts?: { header?: boolean }) => void
>(() => {});

// `undefined` keeps the current item
export const useSetHero = <
	T extends { id: string; thumbnail: KImage | null },
>() =>
	useContext(HeroContext) as (
		item: T | null | undefined,
		opts?: { header?: boolean },
	) => void;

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

const backdropIn = {
	opacity: 0,
	animationName: css.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }),
	animationDuration: 520,
	animationTimingFunction: cubicBezier(0.33, 0, 0.2, 1),
	animationFillMode: "both" as const,
};

const backdropOut = {
	animationName: css.keyframes({ from: { opacity: 1 }, to: { opacity: 0 } }),
	animationDuration: 300,
	animationTimingFunction: "ease-in-out",
	animationFillMode: "forwards",
} satisfies CSSAnimationProperties;

// keeps what was removed for `duration`, exiting animations commit on every frame
const useLeaving = <T extends { key: string | number }>(
	shown: T[],
	duration: number,
) => {
	const [state, setState] = useState({
		shown,
		leaving: [] as (T & { until: number })[],
	});
	if (shown.map((x) => x.key).join() !== state.shown.map((x) => x.key).join()) {
		const until = Date.now() + duration;
		setState({
			shown,
			leaving: [
				...state.leaving,
				...(duration ? state.shown.map((x) => ({ ...x, until })) : []),
			].filter((x) => !shown.some((y) => y.key === x.key)),
		});
	}
	useEffect(() => {
		if (!state.leaving.length) return;
		const timeout = setTimeout(
			() =>
				setState((s) => ({
					...s,
					leaving: s.leaving.filter((x) => x.until > Date.now()),
				})),
			Math.min(...state.leaving.map((x) => x.until)) - Date.now(),
		);
		return () => clearTimeout(timeout);
	}, [state.leaving]);
	return [
		...state.leaving.map((x) => ({ ...x, leaving: true })),
		...shown.map((x) => ({ ...x, leaving: false })),
	];
};

export const textOut = {
	animationName: css.keyframes({
		from: { opacity: 1, transform: [{ translateY: 0 }] },
		to: { opacity: 0, transform: [{ translateY: -6 }] },
	}),
	animationDuration: 140,
	animationTimingFunction: cubicBezier(0.42, 0, 1, 1),
	animationFillMode: "forwards",
} satisfies CSSAnimationProperties;

export const Leaving = <T,>({
	items,
	className,
	style,
	children,
}: {
	items: { key: string; item: T }[];
	className?: string | ((item: T) => string);
	style?: CSSAnimationProperties;
	children: (item: T) => ReactNode;
}) => {
	const all = useLeaving(items, textOut.animationDuration);
	return all.map(({ key, item, leaving }) => (
		<Animated.View
			key={key}
			className={typeof className === "function" ? className(item) : className}
			style={leaving ? textOut : style}
		>
			{children(item)}
		</Animated.View>
	));
};

const slide = LinearTransition.duration(380).easing(
	Easing.bezier(0.25, 0.8, 0.25, 1),
);

const shade =
	"linear-gradient(to right, rgba(0, 0, 0, 0.55) 0%, rgba(0, 0, 0, 0.45) 45%, rgba(0, 0, 0, 0) 80%)";

// rows vanish smoothly at the top of their window instead of being cut
export const fadeHeight = rem(4);

const HeroLayer = memo(
	({
		id,
		item,
		leaving,
		onCover,
	}: {
		id: number;
		item: { id: string; thumbnail: KImage | null };
		leaving: boolean;
		onCover: (id: number) => void;
	}) => {
		const [loaded, setLoaded] = useState(!item.thumbnail);
		const cover = useEffectEvent(() => onCover(id));
		useEffect(() => {
			if (!loaded) return;
			const timeout = setTimeout(cover, backdropIn.animationDuration);
			return () => clearTimeout(timeout);
		}, [loaded]);
		// rn has no mask-image: fade the backdrop into the base color
		// with overlays of that color. many stops along a smoothstep so the
		// fade has no visible start or end.
		const [r, g, b] = tint(
			item.thumbnail?.blurhash ?? placeholderBlurhash(item.id),
		);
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
				className="absolute inset-0"
				// faded as a whole, the image would show through its gradients otherwise
				needsOffscreenAlphaCompositing
				renderToHardwareTextureAndroid
				// hidden until its image is there, it would fade in through a flat color
				style={!loaded ? { opacity: 0 } : leaving ? backdropOut : backdropIn}
			>
				<ImageBackground
					src={item.thumbnail}
					quality="high"
					alt=""
					contentPosition={{ left: "70%", top: "25%" }}
					// a blurhash shows up as an extra, flat picture between the old and
					// new. without a backdrop, the random field of missing images
					placeholder={
						item.thumbnail ? null : { blurhash: placeholderBlurhash(item.id) }
					}
					onLoad={() => {
						if (!leaving) setLoaded(true);
					}}
					className="flex-1 bg-transparent"
				>
					{null}
				</ImageBackground>
				<View
					className="absolute inset-0"
					style={{
						// the shade is in the texture, over the screen it would be one more full fill
						backgroundImage: `${shade}, linear-gradient(to right, ${fade(0, 80)}), linear-gradient(to top, ${fade(14, 80)})`,
					}}
				/>
			</Animated.View>
		);
	},
);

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
		prev?: { key: number; item: T | null };
		current?: { key: number; item: T | null };
	}>({});
	const item = layers.current ? layers.current.item : (initial ?? null);
	const lastKey = useRef(0);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const set = useCallback(
		(next: T | null | undefined, opts?: { header?: boolean }) => {
			clearTimeout(timer.current);
			const modeChange = !!opts?.header !== headerRef.current;
			if (modeChange) {
				headerRef.current = !!opts?.header;
				setOnHeader(headerRef.current);
			}
			const show = () => {
				if (next === undefined) return;
				const key = lastKey.current++;
				setLayers((l) => {
					if (l.current && l.current.item?.id === next?.id) return l;
					// nothing under an empty hero, the old backdrop fades out
					if (!next) return { current: { key, item: null } };
					// same backdrop (eg. episodes of a show): keep the layer, a second view
					// loading the same image blanks the first one for a moment
					if (
						l.current?.item &&
						l.current.item.thumbnail?.id === next.thumbnail?.id
					)
						return { ...l, current: { key: l.current.key, item: next } };
					return { prev: l.current, current: { key, item: next } };
				});
			};
			if (modeChange) show();
			else timer.current = setTimeout(show, 180);
		},
		[],
	);
	useEffect(() => () => clearTimeout(timer.current), []);

	// the backdrops under one that covers the screen aren't drawn
	const [covered, setCovered] = useState<number>();
	const isCovered = !!layers.current && covered === layers.current.key;
	const backdrops = useLeaving(
		(isCovered
			? [layers.current]
			: layers.current
				? [
						layers.prev ?? (initial && { key: -1, item: initial }),
						layers.current,
					]
				: [initial && { key: -1, item: initial }]
		).filter((x): x is { key: number; item: T } => !!x?.item),
		isCovered ? 0 : 300,
	);

	// without a backdrop, the same random hue as the image placeholders
	const hash = item
		? (item.thumbnail?.blurhash ?? placeholderBlurhash(item.id))
		: undefined;
	const [r, g, b] = tint(hash);
	const opaque = backdrops.some(
		(x) => !x.leaving && x.key === covered && x.item.thumbnail,
	);
	const focused = useIsFocused();
	useEffect(() => {
		if (!focused) {
			setHeroTint(null);
			return;
		}
		setHeroTint(tint(hash, 0.1));
	}, [focused, hash]);
	useEffect(
		() => () => {
			setHeroTint(null);
		},
		[],
	);

	return (
		<HeroContext.Provider value={set}>
			<View className={cn("flex-1", rail && "-ml-18")}>
				<Animated.View
					className="absolute inset-0"
					style={{
						// every full screen fill costs, don't paint under a backdrop
						opacity: opaque ? 0 : 1,
						backgroundColor: `rgb(${r}, ${g}, ${b})`,
						transitionProperty: "backgroundColor",
						transitionDuration: opaque ? "0ms" : "600ms",
					}}
				/>
				{backdrops.map((layer) => (
					<HeroLayer
						key={layer.key}
						id={layer.key}
						item={layer.item}
						leaving={layer.leaving}
						onCover={setCovered}
					/>
				))}
				{!backdrops.length && (
					<View
						className="absolute inset-0"
						style={{ backgroundImage: shade }}
					/>
				)}
				<Animated.View
					// the rail is drawn over the page, keep the content out of it
					className={cn(showHeader ? headerClassName : "h-80", rail && "ml-18")}
				>
					<Leaving
						items={!showHeader && item ? [{ key: "item", item }] : []}
						className="absolute inset-0"
					>
						{(item) => <Item {...item} />}
					</Leaving>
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
			</View>
		</HeroContext.Provider>
	);
};
