import type { TFunction } from "i18next";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useState,
} from "react";
import { Platform, View } from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import type { Entry, KImage, Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { Image, P } from "~/primitives";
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

	return (
		<HeroContext.Provider value={set}>
			<View className="flex-1">
				<View className="h-89">
					{item && (
						<View className="absolute top-16 left-10 w-200">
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
				<View className="flex-1">{children}</View>
			</View>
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
