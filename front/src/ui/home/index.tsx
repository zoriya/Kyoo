import {
	LegendList,
	type LegendListComponent,
} from "@legendapp/list/react-native";
import { type ReactElement, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { createAnimatedComponent } from "react-native-reanimated";
import { useDLE, useRefresh } from "~/data";
import { Genre, type Show } from "~/models";
import { rem } from "~/primitives";
import { useSetting } from "~/ui/settings/base";
import { fadeHeight, TvHero } from "~/ui/tv-hero";
import { shuffle } from "~/utils";
import { useHeroHeight } from "../hero";
import { HeaderBackground, useScrollNavbar } from "../navbar";
import { GenreGrid } from "./genre";
import { HeroDetails, showHero } from "./hero-details";
import { NewsList } from "./news";
import { NextupList } from "./nextup";
import { Recommended } from "./recommended";
import { Spotlight } from "./spotlight";
import { VerticalRecommended } from "./vertical";

const AnimatedLegendList = createAnimatedComponent(
	LegendList,
) as LegendListComponent;

export const HomePage = () => {
	const genres = useMemo(() => shuffle(Object.values(Genre.enum)), []);
	const [isRefreshing, refresh] = useRefresh(HomePage.queries(genres));
	const imageHeight = useHeroHeight();
	const { scrollHandler, headerProps } = useScrollNavbar({
		imageHeight,
		tab: true,
	});
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const { data } = useDLE(Spotlight.query(), { returnError: true });
	// the persisted spotlight renders first, keep it instead of swapping to the
	// refetched one. that one is persisted and shown on the next launch.
	const [pinned, setPinned] = useState<Show>();
	if (!pinned && data) setPinned(data);
	const spot = pinned ?? data;
	const spotItem = spot ? showHero(spot, preferOriginal, t) : null;

	return (
		<TvHero
			Item={HeroDetails}
			initial={spotItem}
			header={
				spot &&
				spotItem && (
					<Spotlight
						item={spotItem}
						href={spot.href}
						playHref={spot.kind !== "collection" ? spot.playHref : null}
					/>
				)
			}
		>
			<HeaderBackground {...headerProps} />
			<AnimatedLegendList
				estimatedItemSize={340}
				estimatedHeaderSize={Platform.isTV ? 0 : imageHeight}
				drawDistance={600}
				snapToAlignment="item"
				getItemType={(el: ReactElement) => {
					switch (el.type) {
						case GenreGrid:
							return "genre";
						case Recommended:
							return "recommended";
						case VerticalRecommended:
							return "vertical";
						case NextupList:
							return "nextup";
						case NewsList:
							return "news";
						default:
							console.error("unhandled item type in home screen", el);
							return "other";
					}
				}}
				onScroll={scrollHandler}
				scrollEventThrottle={16}
				focusable={false}
				onRefresh={async () => {
					await refresh();
					setPinned(undefined);
				}}
				refreshing={isRefreshing}
				progressViewOffset={60}
				contentContainerStyle={
					Platform.isTV
						? { paddingTop: fadeHeight, paddingBottom: rem(50) }
						: undefined
				}
				{...(Platform.isTV && {
					// a real fade, an overlay can't match the backdrop under the rows
					fadingEdgeLength: { start: fadeHeight, end: 0 },
					scrollAnimationDuration: 380,
					scrollAnimationEasing: [0.25, 0.8, 0.25, 1],
				})}
				ListHeaderComponent={
					Platform.isTV ? undefined : spot && spotItem ? (
						<Spotlight
							item={spotItem}
							href={spot.href}
							playHref={spot.kind !== "collection" ? spot.playHref : null}
						/>
					) : (
						<Spotlight.Loader />
					)
				}
			>
				<NextupList />
				<NewsList />
				{genres
					.filter((_, i) => i < 2)
					.map((x) => (
						<GenreGrid key={x} genre={x} />
					))}
				<Recommended />
				{genres
					.filter((_, i) => i >= 2 && i < 6)
					.map((x) => (
						<GenreGrid key={x} genre={x} />
					))}
				<VerticalRecommended />
				{genres
					.filter((_, i) => i >= 6)
					.map((x) => (
						<GenreGrid key={x} genre={x} />
					))}
			</AnimatedLegendList>
		</TvHero>
	);
};

HomePage.queries = (randomItems: Genre[]) => [
	Spotlight.query(),
	NextupList.query(),
	NewsList.query(),
	...randomItems.filter((_, i) => i < 6).map((x) => GenreGrid.query(x)),
	Recommended.query(),
	VerticalRecommended.query(),
];
