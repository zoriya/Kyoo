import Info from "@material-symbols/svg-400/rounded/info.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import Shuffle from "@material-symbols/svg-400/rounded/shuffle.svg";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import type { QueryIdentifier } from "~/data";
import { Show } from "~/models";
import { Button, Icon, ImageBackground, Link, P, Skeleton } from "~/primitives";
import { useSetHero } from "~/ui/tv-hero";
import { cn } from "~/utils";
import { useHeroHeight } from "../hero";
import { type HeroItem, HeroTitle } from "./hero-details";

const SpotlightBadge = () => {
	const { t } = useTranslation();
	return (
		<View className="mb-2.5 flex-row items-center self-start rounded-full bg-slate-50/15 py-1 pr-3 pl-2">
			<Icon
				icon={Shuffle}
				className="mr-1.5 h-4 w-4 fill-slate-50 dark:fill-slate-50"
			/>
			<P className="font-headers text-xs font-semibold tracking-widest text-slate-50 uppercase dark:text-slate-50">
				{t("home.spotlight")}
			</P>
		</View>
	);
};

export const Spotlight = ({
	item,
	href,
	playHref,
	className,
	...props
}: {
	item: HeroItem;
	href: string;
	playHref: string | null;
} & Partial<ComponentProps<typeof ImageBackground>>) => {
	const { t } = useTranslation();
	const height = useHeroHeight();
	const setHero = useSetHero();

	const content = (
		<View className="absolute bottom-0 m-4 md:w-3/5 tv:static tv:m-0 tv:w-full">
			<SpotlightBadge />
			<HeroTitle
				key={item.id}
				name={item.name}
				logo={item.logo}
				logoClassName="absolute bottom-0 left-0 h-20 w-70 sm:h-26 sm:w-95 tv:h-35 tv:w-130"
				nameClassName="absolute inset-x-0 bottom-0"
				textClassName="text-3xl sm:text-5xl tv:text-6xl"
			/>
			{item.subtitle && (
				<P
					numberOfLines={1}
					className="mt-3.5 font-headers text-lg font-semibold text-slate-100 max-sm:hidden dark:text-slate-100"
				>
					{item.subtitle}
				</P>
			)}
			<P
				numberOfLines={2}
				className="mt-2 text-slate-300 max-sm:hidden dark:text-slate-300 tv:text-xl"
			>
				{item.description}
			</P>
			<View className="mt-5 flex-row gap-3">
				{playHref && (
					<Button
						as={Link}
						href={playHref}
						icon={PlayArrow}
						text={t("show.play")}
						className="border-0 bg-slate-50/15 py-2 pr-5 pl-3 not-tv:bg-accent highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45"
						textClassName="text-slate-200 dark:text-slate-200"
						iconClassName="fill-slate-200 dark:fill-slate-200"
						hasTVPreferredFocus
						onFocus={() => setHero(item, { header: true })}
					/>
				)}
				<Button
					as={Link}
					href={href}
					icon={Info}
					text={t("home.info")}
					className="border-0 bg-slate-50/15 py-2 pr-5 pl-3 highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45"
					textClassName="text-slate-200 dark:text-slate-200"
					iconClassName="fill-slate-200 dark:fill-slate-200"
					hasTVPreferredFocus={!playHref}
					onFocus={() => setHero(item, { header: true })}
				/>
			</View>
		</View>
	);

	if (Platform.isTV) return content;
	return (
		<ImageBackground
			src={item.thumbnail}
			alt=""
			quality="high"
			className={cn("w-full", className)}
			style={{ height }}
			{...props}
		>
			<View className="absolute inset-0 bg-linear-to-b from-transparent to-slate-950/70" />
			{content}
		</ImageBackground>
	);
};

Spotlight.Loader = ({
	className,
	...props
}: Partial<ComponentProps<typeof ImageBackground>>) => {
	const height = useHeroHeight();

	return (
		<ImageBackground
			src={null}
			alt=""
			quality="high"
			className={cn("w-full", className)}
			style={{ height }}
			{...props}
		>
			<View className="absolute inset-0 bg-linear-to-b from-transparent to-slate-950/70" />
			<View className="absolute bottom-0 m-4 md:w-3/5">
				<SpotlightBadge />
				<Skeleton className="h-10 w-2/5" />
				<Skeleton lines={2} className="mt-2 max-sm:hidden" />
				<View className="mt-5 flex-row gap-3">
					<Skeleton className="h-10 w-28 rounded-full" />
					<Skeleton className="h-10 w-28 rounded-full" />
				</View>
			</View>
		</ImageBackground>
	);
};

Spotlight.query = (): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", "shows", "random"],
	params: {
		with: ["firstEntry", "firstShow"],
	},
});
