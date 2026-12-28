import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import { Rating } from "~/components/rating";
import {
	OfflineBoundary,
	OfflineView,
	type QueryIdentifier,
	useInfiniteDLE,
} from "~/data";
import { Show } from "~/models";
import { showImages } from "~/models/utils/images";
import { Button, ImageBackground, Link, P } from "~/primitives";
import { SvgWave } from "~/ui/details/wave";
import { useSetting } from "~/ui/settings/base";
import { cn, getDisplayDate } from "~/utils";
import { Header } from "./genre";
import { HeroTitle } from "./hero-details";
import { RecommendedRow } from "./recommended";

export const VerticalRecommended = () => {
	const { t } = useTranslation();

	if (Platform.isTV)
		return <RecommendedRow query={VerticalRecommended.query()} />;
	return (
		<View>
			<View
				className="h-14 w-full bg-card md:h-22.5"
				style={{ transform: [{ scaleX: -1 }] }}
			>
				<SvgWave className="fill-background" />
			</View>
			<Header title={t("home.picked")} />
			<OfflineBoundary fallback={(retry) => <OfflineView retry={retry} />}>
				<VerticalList />
			</OfflineBoundary>
		</View>
	);
};

const Banner = ({ show }: { show: Show }) => {
	const { t } = useTranslation();
	const router = useRouter();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const images = showImages(show, preferOriginal);
	const rated = Object.keys(show.rating ?? {}).length > 0;
	const next =
		show.kind === "serie" ? (show.nextEntry ?? show.firstEntry) : null;

	return (
		<Link
			href={show.href}
			className={cn(
				"group overflow-hidden rounded-2xl outline-0",
				"ring-highlight transition-shadow duration-150 hover:ring-3 focus-visible:ring-3 has-focus-visible:ring-3",
			)}
		>
			<ImageBackground
				src={show.backdrop ?? images.thumbnail}
				quality="high"
				alt=""
				contentPosition={{ top: "30%", left: "50%" }}
				className="h-70 justify-end"
			>
				<View className="absolute inset-0 bg-linear-to-r from-dark/90 via-dark/70 via-35% to-transparent to-70% max-md:via-dark/80 max-md:to-dark/40" />
				<View className="max-w-140 gap-3 p-5 md:px-9 md:py-8">
					<HeroTitle
						name={show.name}
						logo={images.logo}
						logoClassName="absolute bottom-0 left-0 h-21 w-75"
						nameClassName="absolute inset-x-0 bottom-0"
						textClassName="text-3xl transition-colors not-tv:group-highlighted:text-link!"
					/>
					<View className="flex-row items-center gap-x-2">
						{rated && (
							<Rating
								rating={show.rating}
								iconClassName="h-4 w-4 fill-amber-500 dark:fill-amber-500"
								textClassName="font-semibold text-slate-50 dark:text-slate-50"
								totalClassName="hidden"
							/>
						)}
						<P
							numberOfLines={1}
							className="shrink text-sm text-slate-50 dark:text-slate-50"
						>
							{[
								rated && "",
								getDisplayDate(show),
								...show.genres.slice(0, 3).map((x) => t(`genres.${x}`)),
							]
								.filter((x) => x !== false && x !== null)
								.join(" · ")}
						</P>
					</View>
					<P
						numberOfLines={2}
						className="text-sm leading-6 text-slate-300 max-sm:hidden dark:text-slate-300"
					>
						{show.description}
					</P>
					<View className="flex-row flex-wrap items-center gap-2.5">
						{show.playHref && (
							<Button
								// a link would nest an <a> in the card's one
								onPress={(e) => {
									e.preventDefault();
									router.push(show.playHref!);
								}}
								icon={PlayArrow}
								text={
									next
										? `${t("show.play")} ${entryDisplayNumber(next)}`
										: t("show.play")
								}
								className="py-2.5 pr-5 pl-4"
								textClassName="text-sm font-semibold text-slate-50 dark:text-slate-50"
								iconClassName="fill-slate-50 dark:fill-slate-50"
							/>
						)}
						<Button
							onPress={(e) => {
								e.preventDefault();
								router.push(show.href);
							}}
							text={t("home.info")}
							className="bg-slate-50/10 px-4.5 py-2.5 highlighted:bg-slate-50/20"
							textClassName="text-sm font-medium text-slate-50 dark:text-slate-50"
						/>
					</View>
				</View>
			</ImageBackground>
		</Link>
	);
};

const VerticalList = () => {
	const { items } = useInfiniteDLE(VerticalRecommended.query());

	return (
		<View className="gap-4 px-3 py-1 md:px-9">
			{items.map((x) => (
				<Banner key={x.id} show={x} />
			))}
		</View>
	);
};

VerticalRecommended.query = (): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "shows"],
	params: {
		sort: "random",
		limit: Platform.isTV ? 20 : 3,
		ignoreInCollection: true,
		with: ["firstEntry", "nextEntry"],
	},
});
