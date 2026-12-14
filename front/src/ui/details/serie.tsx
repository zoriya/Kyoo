import type { LegendListRef } from "@legendapp/list/react-native";
import { Suspense, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EntryLine, entryDisplayNumber } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import {
	InfiniteView,
	type QueryIdentifier,
	useDLE,
	useInfiniteDLE,
} from "~/data";
import { Entry, type Serie } from "~/models";
import { useBreakpointValue } from "~/primitives";
import { EmptyView } from "~/ui/empty-view";
import { useQueryState } from "~/utils";
import { HeaderBackground, useScrollNavbar } from "../navbar";
import { Footer } from "./about";
import { CollectionCard } from "./collection-card";
import { Header } from "./hero";
import { NextSeason, SeasonHeading } from "./serie-season";
import { Toolbar } from "./serie-toolbar";
import { Staff } from "./staff";

export const SerieDetails = () => {
	const { t } = useTranslation();
	const [slug] = useQueryState("slug", undefined!);
	const list = useRef<LegendListRef>(null);
	const heroHeight = useRef(0);
	const [seasonParam, setSeasonParam] = useQueryState<string | undefined>(
		"season",
		undefined,
	);
	const [search, setSearch] = useQueryState("search", "");
	const insets = useSafeAreaInsets();
	const [selected, setSelected] = useState<EntrySelectEntry | null>(null);
	const { scrollHandler, headerProps, headerHeight } = useScrollNavbar({
		imageHeight: useBreakpointValue({ xs: 360, md: 440, xl: 600 }),
	});
	const stickyOffset =
		headerHeight - useBreakpointValue({ xs: 24, md: 40 }) + 8;
	const setSeason = (season: number, scroll: boolean) => {
		const top = heroHeight.current - stickyOffset;
		if (scroll || (list.current?.getState().scroll ?? 0) > top)
			list.current?.scrollToOffset({ offset: top, animated: true });
		setSeasonParam(`${season}`);
	};

	const { data } = useDLE(Header.query("serie", slug));
	const serie = data as Serie | undefined;
	const next = serie?.nextEntry ?? serie?.firstEntry;
	const season: number | undefined =
		seasonParam !== undefined && !Number.isNaN(Number(seasonParam))
			? Number(seasonParam)
			: serie && (!next ? 1 : next.kind === "episode" ? next.seasonNumber : 0);

	const { items, ...source } = useInfiniteDLE({
		...SerieDetails.query(slug, season ?? 1, search),
		cancelPrevious: true,
	});

	return (
		<View className="flex-1 bg-background web:bg-linear-to-b web:from-background web:from-50% web:to-elevated web:to-50%">
			<HeaderBackground {...headerProps} />
			<View className="z-0 flex-1">
				<InfiniteView
					ref={list}
					source={{
						...source,
						isFetching: source.isFetching || season === undefined,
						items: [
							{
								kind: "toolbar" as const,
								id: "toolbar",
								name: serie?.name,
								season,
								search,
							},
							...(!search && season !== undefined
								? [{ kind: "season" as const, id: "season", season }]
								: []),
							...(season === undefined ? [] : items).map((x) => ({
								kind: "entry" as const,
								id: x.id,
								entry: x,
								upNext: serie?.nextEntry?.id === x.id,
								displayNumber:
									!search && x.kind === "episode"
										? `${x.episodeNumber}.`
										: entryDisplayNumber(x),
							})),
							...(items.length === 0 &&
							!source.isFetching &&
							season !== undefined
								? [{ kind: "empty" as const, id: "empty", search }]
								: []),
							// empty row to disable the sticky toolbar over the footer
							...(!source.isFetching && season !== undefined
								? [{ kind: "end" as const, id: "end" }]
								: []),
						],
					}}
					layout={EntryLine.layout}
					placeholderCount={6}
					onScroll={scrollHandler}
					scrollEventThrottle={16}
					contentContainerClassName="web:bg-linear-to-t web:from-elevated web:from-[2px] web:to-background web:to-[2px]"
					getItemType={(item) => item.kind}
					getStickyIndices={(items) =>
						items.flatMap((x, i) =>
							x.kind === "toolbar" || x.kind === "end" ? [i] : [],
						)
					}
					stickyHeaderConfig={{ offset: stickyOffset }}
					Header={
						<View
							onLayout={(e) => {
								heroHeight.current = e.nativeEvent.layout.height;
							}}
						>
							<Header kind="serie" slug={slug} />
							{serie?.collection && (
								<View className="mt-10 w-full max-w-7xl self-center px-4 max-md:mt-6 md:px-10">
									<CollectionCard
										collection={serie.collection}
										current={serie.id}
									/>
								</View>
							)}
						</View>
					}
					Render={({ item }) => {
						if (item.kind === "toolbar") {
							return (
								<Toolbar
									slug={slug}
									name={item.name}
									season={item.season}
									setSeason={(x) => setSeason(x, false)}
									search={item.search}
									setSearch={setSearch}
								/>
							);
						}
						if (item.kind === "season") {
							return (
								<Suspense fallback={null}>
									<SeasonHeading slug={slug} season={item.season} />
								</Suspense>
							);
						}
						if (item.kind === "end") return <View />;
						if (item.kind === "empty") {
							return (
								<EmptyView
									message={
										item.search
											? t("show.searchNone", { query: item.search })
											: t("show.episode-none")
									}
									className="w-full max-w-7xl self-center px-4 py-10 md:px-10"
								/>
							);
						}
						return (
							<View className="w-full max-w-7xl self-center px-4 py-0.5 max-md:px-2 md:px-10">
								<EntryLine
									{...item.entry}
									href={item.entry.href}
									videos={item.entry.videos}
									serieSlug={null}
									upNext={item.upNext}
									displayNumber={item.displayNumber}
									watchedPercent={item.entry.progress?.percent ?? 0}
									onSelectVideos={(download) =>
										setSelected({
											displayNumber: entryDisplayNumber(item.entry),
											name: item.entry.name,
											videos: item.entry.videos!,
											lastPlayed: item.entry.progress?.videoId,
											download,
										})
									}
								/>
							</View>
						);
					}}
					Loader={() => (
						<View className="w-full max-w-7xl self-center px-4 py-0.5 max-md:px-2 md:px-10">
							<EntryLine.Loader />
						</View>
					)}
					Footer={
						<View>
							{!search && season !== undefined && (
								<Suspense fallback={null}>
									<NextSeason
										slug={slug}
										season={season}
										onPress={(x) => setSeason(x, true)}
									/>
								</Suspense>
							)}
							{serie && (
								<Footer
									data={serie}
									staff={<Staff kind="serie" slug={slug} />}
								/>
							)}
						</View>
					}
				/>
			</View>
			<EntrySelect entry={selected} onClose={() => setSelected(null)} />
		</View>
	);
};

SerieDetails.query = (
	slug: string,
	season: number,
	query: string,
): QueryIdentifier<Entry> => ({
	schema: Entry,
	path: ["api", "series", slug, "entries"],
	params: {
		query: query || undefined,
		filter: query
			? undefined
			: season === 0
				? "kind ne episode"
				: `seasonNumber eq ${season}`,
		sort: "order",
	},
	infinite: true,
});
