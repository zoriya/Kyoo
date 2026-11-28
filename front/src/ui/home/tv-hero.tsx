import { converter } from "culori";
import type { TFunction } from "i18next";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useState,
} from "react";
import { Platform, View } from "react-native";
import Animated from "react-native-reanimated";
import { entryDisplayNumber } from "~/components/entries";
import type { Entry, KImage, Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { Image, ImageBackground, P, rem } from "~/primitives";
import { useIsImageReady } from "~/primitives/image/ready";
import { getDisplayDate } from "~/utils";

export type HeroItem = {
	id: string;
	name: string;
	logo: KImage | null;
	thumbnail: KImage | null;
	subtitle: string | null;
	tagline: string | null;
	description: string | null;
};

const HeroContext = createContext<(item: HeroItem) => void>(() => {});

export const useSetHero = () => useContext(HeroContext);

const toHsl = converter("hsl");
const toRgb = converter("rgb");
const base83 =
	"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";
// chars 2 to 5 of a blurhash are the average color of the image. keep its hue
// and saturation, dark enough to back the whole screen: hsl(h, s, 10%) as rgb.
const tint = (hash: string | undefined) => {
	const avg = hash
		? [...hash.slice(2, 6)].reduce((acc, c) => acc * 83 + base83.indexOf(c), 0)
		: null;
	const hsl =
		avg !== null ? toHsl(`#${avg.toString(16).padStart(6, "0")}`) : null;
	const { r, g, b } = toRgb({
		mode: "hsl",
		h: hsl?.h ?? 240,
		s: hsl?.s ?? 0.2,
		l: 0.1,
	});
	return [r, g, b].map((x) => Math.round(x * 255));
};

// rows vanish smoothly at the top of their window instead of being cut
export const fadeHeight = rem(4);

export const TvHero = ({ children }: { children: ReactNode }) => {
	if (!Platform.isTV) return children;
	return <Hero>{children}</Hero>;
};

const Hero = ({ children }: { children: ReactNode }) => {
	const [item, setItem] = useState<HeroItem | null>(null);
	const set = useCallback(
		(next: HeroItem) => setItem((prev) => (prev?.id === next.id ? prev : next)),
		[],
	);
	const logoReady = useIsImageReady(item?.logo ?? null);

	const [r, g, b] = tint(item?.thumbnail?.blurhash);
	// rn has no mask-image: fade the backdrop into the base color with overlays
	// of that color. many stops along a smoothstep so the fade has no visible
	// start or end.
	const fade = (from: number, to: number) =>
		[...Array(11)]
			.map((_, i) => {
				const t = i / 10;
				const alpha = 1 - t * t * (3 - 2 * t);
				return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)}) ${from + (to - from) * t}%`;
			})
			.join(", ");

	return (
		<HeroContext.Provider value={set}>
			<Animated.View
				className="-ml-18 flex-1"
				style={{
					backgroundColor: `rgb(${r}, ${g}, ${b})`,
					transitionProperty: "backgroundColor",
					transitionDuration: "600ms",
				}}
			>
				{item?.thumbnail && (
					<ImageBackground
						key={item.id}
						src={item.thumbnail}
						quality="high"
						alt=""
						contentPosition={{ left: "70%", top: "25%" }}
						transition={{ duration: 500, effect: "cross-dissolve" }}
						className="absolute inset-0 bg-transparent"
					>
						{null}
					</ImageBackground>
				)}
				<View
					className="absolute inset-0"
					style={{
						backgroundImage: `linear-gradient(to right, ${fade(0, 64)}), linear-gradient(to top, ${fade(14, 80)})`,
					}}
				/>
				<View className="h-80">
					{item && (
						<View className="absolute top-12 left-28 w-200">
							<View className="h-26 justify-end">
								{item.logo && logoReady ? (
									<Image
										src={item.logo}
										quality="medium"
										alt={item.name}
										contentFit="contain"
										contentPosition="left bottom"
										placeholder={null}
										className="h-26 w-95 rounded-none bg-transparent"
									/>
								) : (
									<P
										numberOfLines={2}
										className="font-headers text-5xl font-bold text-slate-50 dark:text-slate-50"
									>
										{item.name}
									</P>
								)}
							</View>
							{item.subtitle && (
								<P
									numberOfLines={1}
									className="mt-3.5 font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
								>
									{item.subtitle}
								</P>
							)}
							{item.tagline && (
								<P
									numberOfLines={1}
									className="mt-1.5 text-slate-300 italic dark:text-slate-300"
								>
									{item.tagline}
								</P>
							)}
							<P
								numberOfLines={3}
								className="mt-2 text-xl text-slate-300 dark:text-slate-300"
							>
								{item.description}
							</P>
						</View>
					)}
				</View>
				<View className="flex-1 pl-18">{children}</View>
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
