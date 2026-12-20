import Bookmark from "@material-symbols/svg-400/rounded/bookmark-fill.svg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { EntryBox, entryDisplayNumber, entryMap } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import { ItemGrid, itemMap, useItemGridLayout } from "~/components/items";
import { Fetch, InfiniteFetch, type QueryIdentifier } from "~/data";
import { type Entry, HistoryEntry, Show, User } from "~/models";
import {
	Avatar,
	H1,
	H3,
	P,
	rem,
	Segmented,
	Skeleton,
	useBreakpointMap,
	useBreakpointValue,
} from "~/primitives";
import { SvgWave } from "~/ui/details/wave";
import { EmptyView } from "~/ui/empty-view";
import { CardRow } from "~/ui/home/card-row";
import { NeedPermission } from "~/ui/need-permission";
import { useSetting } from "~/ui/settings/base";
import { useQueryState } from "~/utils";

const statusTabs = [
	"all",
	"watching",
	"planned",
	"completed",
	"rewatching",
	"dropped",
] as const;

type WatchlistFilter = (typeof statusTabs)[number];

const ProfileBand = ({ user }: { user: User | null }) => {
	const { t } = useTranslation();

	return (
		<View>
			<View className="bg-card">
				<View className="flex-row items-center gap-4 px-4 pt-6 pb-6 md:gap-7 md:px-9 md:pt-8 md:pb-8">
					{user ? (
						<Avatar
							src={user.logo}
							placeholder={user.username}
							className="h-20 w-20 justify-center shadow-xl ring-4 shadow-black/30 ring-background md:h-28 md:w-28"
							placeholderClassName="font-headers text-4xl font-bold md:text-5xl"
						/>
					) : (
						<Avatar.Loader className="h-20 w-20 md:h-28 md:w-28" />
					)}
					<View className="min-w-40 flex-1 gap-2">
						{user ? (
							<H1 className="text-4xl font-bold">{user.username}</H1>
						) : (
							<Skeleton className="h-10 w-48" />
						)}
						{user?.isAdmin && (
							<View className="self-start rounded-md bg-accent/20 px-2 py-0.5">
								<P className="text-xs font-semibold text-accent dark:text-purple-300">
									{t("navbar.admin")}
								</P>
							</View>
						)}
					</View>
				</View>
			</View>
			<View className="h-10 w-full bg-card md:h-16">
				<SvgWave className="fill-background" />
			</View>
		</View>
	);
};

const ProfileHeader = ({
	slug,
	status,
	setStatus,
}: {
	slug: string;
	status: WatchlistFilter;
	setStatus: (value: WatchlistFilter) => void;
}) => {
	const { t } = useTranslation();
	const [selected, setSelected] = useState<EntrySelectEntry | null>(null);
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });
	const { gap } = useBreakpointMap(ItemGrid.layout);

	return (
		// the list only cancels its own gap for its header, not the page's padding
		<View className="gap-4 pb-6" style={{ marginHorizontal: gap - padding }}>
			<Fetch
				query={ProfilePage.userQuery(slug)}
				Render={(user) => <ProfileBand user={user} />}
				Loader={() => <ProfileBand user={null} />}
			/>

			<View>
				<H3 className="mb-3 px-3 text-2xl font-bold md:px-9">
					{t("profile.history")}
				</H3>
				<CardRow
					extraData={preferOriginal}
					query={ProfilePage.historyQuery(slug)}
					layout={{ ...EntryBox.layout, layout: "horizontal" }}
					getKey={(x) => `${x.id}-${x.progress?.playedDate?.toISOString()}`}
					Empty={<EmptyView message={t("home.none")} />}
					Render={({ item }) => (
						<EntryBox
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
			</View>

			<View className="mt-4 px-3 md:px-9">
				<H3 className="mb-3 text-2xl font-bold">{t("profile.watchlist")}</H3>
				<ScrollView horizontal showsHorizontalScrollIndicator={false}>
					<Segmented
						options={statusTabs.map((x) => ({
							label: t(`profile.statuses.${x}`),
							value: x,
						}))}
						value={status}
						setValue={setStatus}
					/>
				</ScrollView>
			</View>
			<EntrySelect entry={selected} onClose={() => setSelected(null)} />
		</View>
	);
};

export const ProfilePage = () => {
	const [slug] = useQueryState<string>("slug", undefined!);

	return <ProfileScreen slug={slug} />;
};

export const ProfileScreen = ({ slug }: { slug: string }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const [status, setStatus] = useQueryState<WatchlistFilter>("status", "all");
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });

	return (
		<NeedPermission permission={slug === "me" ? undefined : "users.read"}>
			<InfiniteFetch
				extraData={preferOriginal}
				query={ProfilePage.watchlistQuery(slug, status)}
				layout={useItemGridLayout(padding)}
				contentContainerStyle={{ paddingLeft: padding, paddingRight: padding }}
				Header={
					<ProfileHeader slug={slug} status={status} setStatus={setStatus} />
				}
				Render={({ item }) => <ItemGrid {...itemMap(item, preferOriginal)} />}
				Loader={() => <ItemGrid.Loader />}
				Empty={
					<EmptyView
						icon={Bookmark}
						title={t("profile.empty")}
						message={t("profile.empty-description")}
						action={{
							text: t("profile.empty-action"),
							href: "/browse?sort=-createdAt",
						}}
						className="py-12"
					/>
				}
			/>
		</NeedPermission>
	);
};

ProfilePage.watchlistQuery = (
	slug: string,
	status: WatchlistFilter,
): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "profiles", slug, "watchlist"],
	params: {
		...(status !== "all" ? { filter: `watchStatus eq ${status}` } : {}),
	},
});

ProfilePage.historyQuery = (slug: string): QueryIdentifier<Entry> => ({
	schema: HistoryEntry,
	infinite: true,
	path: ["api", "profiles", slug, "history"],
});

ProfilePage.userQuery = (slug: string): QueryIdentifier<User> => ({
	schema: User,
	path: ["auth", "users", slug],
});
