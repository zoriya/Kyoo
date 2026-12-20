import BookmarkFill from "@material-symbols/svg-400/rounded/bookmark-fill.svg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { EntryBox, entryDisplayNumber, entryMap } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import { ItemGrid, itemMap } from "~/components/items";
import { InfiniteFetch, useDLE } from "~/data";
import {
	Avatar,
	FocusGroup,
	P,
	rem,
	Segmented,
	useBreakpointMap,
} from "~/primitives";
import { EmptyView } from "~/ui/empty-view";
import { CardRow } from "~/ui/home/card-row";
import { Header } from "~/ui/home/genre";
import { entryHero, HeroDetails, showHero } from "~/ui/home/hero-details";
import { NeedPermission } from "~/ui/need-permission";
import { useSetting } from "~/ui/settings/base";
import { fadeHeight, TvHero, useSetHero } from "~/ui/tv-hero";
import { useQueryState } from "~/utils";
import {
	historyQuery,
	statusTabs,
	userQuery,
	type WatchlistFilter,
	watchlistQuery,
} from "./types";

const UserChip = ({ slug }: { slug: string }) => {
	const { t } = useTranslation();
	const { data: user } = useDLE(userQuery(slug));
	if (!user) return null;

	return (
		<View className="flex-row items-center gap-2 rounded-full bg-black/60 py-1 pr-3.5 pl-1">
			<Avatar
				src={user.logo}
				placeholder={user.username}
				className="h-7 w-7"
				placeholderClassName="text-sm"
			/>
			<P className="font-headers text-sm font-semibold text-slate-200 dark:text-slate-200">
				{user.username}
			</P>
			{user.isAdmin && (
				<P className="text-xs font-semibold text-purple-300 dark:text-purple-300">
					{t("navbar.admin")}
				</P>
			)}
		</View>
	);
};

const History = ({ slug }: { slug: string }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const [selected, setSelected] = useState<EntrySelectEntry | null>(null);
	const setHero = useSetHero();

	return (
		<>
			<Header title={t("profile.history")}>
				<CardRow
					extraData={preferOriginal}
					query={historyQuery(slug)}
					layout={{ ...ItemGrid.layout, layout: "horizontal" }}
					getKey={(x) => `${x.id}-${x.progress?.playedDate?.toISOString()}`}
					Empty={<EmptyView message={t("home.none")} className="py-6" />}
					Render={({ item }) => (
						<EntryBox
							onFocus={() => setHero(entryHero(item, preferOriginal))}
							{...entryMap(item, preferOriginal)}
							onSelectVideos={(download) =>
								setSelected({
									displayNumber: entryDisplayNumber(item),
									name: item.name,
									videos: item.videos!,
									download,
								})
							}
						/>
					)}
					Loader={EntryBox.Loader}
				/>
			</Header>
			<EntrySelect entry={selected} onClose={() => setSelected(null)} />
		</>
	);
};

const StatusTabs = ({
	status,
	setStatus,
}: {
	status: WatchlistFilter;
	setStatus: (value: WatchlistFilter) => void;
}) => {
	const { t } = useTranslation();

	return (
		<Header title={t("profile.watchlist")}>
			<View className="mt-3 mb-3 ml-9 flex-row">
				<Segmented
					options={statusTabs.map((x) => ({
						label: t(`profile.statuses.${x}`),
						value: x,
					}))}
					value={status}
					setValue={setStatus}
				/>
			</View>
		</Header>
	);
};

const Watchlist = ({ slug }: { slug: string }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const [status, setStatus] = useQueryState<WatchlistFilter>("status", "all");
	const setHero = useSetHero();
	const { gap } = useBreakpointMap(ItemGrid.layout);

	return (
		<InfiniteFetch
			query={watchlistQuery(slug, status)}
			layout={ItemGrid.layout}
			extraData={preferOriginal}
			Header={
				<View style={{ marginLeft: gap - rem(9), marginRight: gap - rem(8) }}>
					<History slug={slug} />
					<StatusTabs status={status} setStatus={setStatus} />
				</View>
			}
			Render={({ item }) => (
				<View scrollSnapOffset={fadeHeight} collapsable={false}>
					<ItemGrid
						{...itemMap(item, preferOriginal)}
						onFocus={() => setHero(showHero(item, preferOriginal, t))}
					/>
				</View>
			)}
			Loader={() => <ItemGrid.Loader />}
			Empty={
				<EmptyView
					icon={BookmarkFill}
					title={t("profile.empty")}
					message={t("profile.empty-description")}
					action={{
						text: t("profile.empty-action"),
						href: "/browse?sort=-createdAt",
					}}
					className="py-12"
				/>
			}
			snapToAlignment="item"
			scrollAnimationDuration={380}
			fadingEdgeLength={{ start: fadeHeight, end: 0 }}
			contentContainerStyle={{
				paddingTop: fadeHeight,
				paddingBottom: rem(50),
				// align the posters with the hero's text, like browse
				paddingLeft: rem(9),
				paddingRight: rem(8),
			}}
		/>
	);
};

export const ProfilePage = () => {
	const [slug] = useQueryState<string>("slug", undefined!);

	return <ProfileScreen slug={slug} rail={false} />;
};

export const ProfileScreen = ({
	slug,
	rail = true,
}: {
	slug: string;
	rail?: boolean;
}) => {
	return (
		<NeedPermission permission={slug === "me" ? undefined : "users.read"}>
			<View className="flex-1">
				<TvHero Item={HeroDetails} rail={rail}>
					<FocusGroup autoFocus className="flex-1">
						<Watchlist slug={slug} />
					</FocusGroup>
				</TvHero>
				<View className="absolute top-7 right-10">
					<UserChip slug={slug} />
				</View>
			</View>
		</NeedPermission>
	);
};
