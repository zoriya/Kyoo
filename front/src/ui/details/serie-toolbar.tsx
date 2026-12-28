import Close from "@material-symbols/svg-400/rounded/close.svg";
import DownloadIcon from "@material-symbols/svg-400/rounded/download.svg";
import FormatList from "@material-symbols/svg-400/rounded/format_list_bulleted.svg";
import MoreVert from "@material-symbols/svg-400/rounded/more_vert.svg";
import SearchIcon from "@material-symbols/svg-400/rounded/search.svg";
import { Suspense } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { watchListIcon } from "~/components/items/watchlist-info";
import { useInfiniteFetch, useMutation } from "~/data";
import {
	Icon,
	IconButton,
	Input,
	Menu,
	P,
	Skeleton,
	Tabs,
	tooltip,
	useAlert,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { useDownloadSeason } from "~/ui/downloads/button";
import { canDownload } from "~/ui/downloads/download";
import { cn } from "~/utils";
import { SeasonHeader } from "./season";

export const SeasonMenu = ({
	slug,
	season,
}: {
	slug: string;
	season: number;
}) => {
	const { t } = useTranslation();
	const account = useAccount();
	const markAsSeen = useMutation(() => ({
		method: "POST",
		path: ["api", "series", slug, "seasons", `${season}`, "history"],
		invalidate: { path: ["api", "series", slug], nested: true },
	}));
	const alert = useAlert();
	const downloadSeason = useDownloadSeason(slug, season);
	const canMark = !!account && season !== 0;
	if (!canMark && !canDownload) return null;

	return (
		<Menu
			Trigger={IconButton}
			icon={MoreVert}
			className="h-9 w-9 items-center justify-center border border-outline"
			{...tooltip(t("misc.more"))}
		>
			{() => (
				<>
					{canMark && (
						<Menu.Item
							label={t("show.watchlistMark.completed")}
							icon={watchListIcon("completed")}
							onSelect={() => {
								if (markAsSeen.isPending) return;
								markAsSeen.mutate();
							}}
						/>
					)}
					{canDownload && (
						<Menu.Item
							label={t("downloads.season")}
							icon={DownloadIcon}
							onSelect={() =>
								downloadSeason().catch((e) =>
									alert({
										title: t("downloads.status.failed"),
										message: e?.message ?? String(e),
										align: "left",
									}),
								)
							}
						/>
					)}
				</>
			)}
		</Menu>
	);
};

const Seasons = ({
	slug,
	season,
	setSeason,
}: {
	slug: string;
	season: number | undefined;
	setSeason: (season: number) => void;
}) => {
	const { t } = useTranslation();
	const { items: seasons } = useInfiniteFetch(SeasonHeader.query(slug));

	return (
		<View className="shrink grow-0 flex-row items-center gap-2">
			{seasons.length > 1 && (
				<Menu
					Trigger={IconButton}
					icon={FormatList}
					className="h-9 w-9 items-center justify-center border border-outline"
					{...tooltip(t("show.jumpToSeason"))}
				>
					{seasons.map((x) => (
						<Menu.Item
							key={x.seasonNumber}
							label={
								x.seasonNumber === 0
									? t("show.specials")
									: [t("show.season", { number: x.seasonNumber }), x.name]
											.filter((x) => x)
											.join(" · ")
							}
							selected={season === x.seasonNumber}
							onSelect={() => setSeason(x.seasonNumber)}
						/>
					))}
				</Menu>
			)}
			<Tabs
				tabs={seasons.map((x) => ({
					label:
						x.seasonNumber === 0
							? t("show.specials")
							: t("show.season", { number: x.seasonNumber }),
					value: x.seasonNumber,
					subtitle: `${x.entriesCount}`,
				}))}
				value={season}
				setValue={setSeason}
			/>
		</View>
	);
};

export const Toolbar = ({
	slug,
	name,
	season,
	setSeason,
	search,
	setSearch,
}: {
	slug: string;
	name: string | undefined;
	season: number | undefined;
	setSeason: (season: number) => void;
	search: string;
	// without it, only the seasons are shown (the player's episode list)
	setSearch?: (q: string) => void;
}) => {
	const { t } = useTranslation();

	return (
		<View
			className={cn(
				"bg-background pb-3",
				setSearch ? "pt-10 max-md:pt-6" : "pt-4",
			)}
		>
			<View className="w-full max-w-7xl self-center px-4 md:px-10">
				<View
					className={cn(
						"-mx-3 gap-3 border-b border-outline px-3 pb-3",
						setSearch
							? "max-lg:flex-col-reverse lg:flex-row lg:items-center"
							: "flex-row items-center",
					)}
				>
					{!search && (
						<Suspense
							fallback={
								<View className="flex-row gap-2">
									<Skeleton
										variant="custom"
										className="h-9 w-24 rounded-full"
									/>
									<Skeleton
										variant="custom"
										className="h-9 w-24 rounded-full"
									/>
									<Skeleton
										variant="custom"
										className="h-9 w-24 rounded-full"
									/>
								</View>
							}
						>
							<Seasons slug={slug} season={season} setSeason={setSeason} />
						</Suspense>
					)}
					<View
						className={cn(
							"flex-row items-center gap-3",
							setSearch ? "lg:ml-auto" : "ml-auto",
						)}
					>
						{setSearch && (
							<Input
								value={search}
								onChangeText={setSearch}
								placeholder={t("show.searchIn", { name })}
								aria-label={t("show.searchIn", { name })}
								left={<Icon icon={SearchIcon} className="mr-2 h-4.5 w-4.5" />}
								right={
									search ? (
										<IconButton
											icon={Close}
											onPress={() => setSearch("")}
											className="p-1"
											iconClassName="h-4 w-4"
											{...tooltip(t("search.clear"))}
										/>
									) : null
								}
								containerClassName="h-10 flex-1 rounded-full border-0 bg-card py-0 pr-2 pl-3.5 lg:w-75 lg:flex-none"
								className="text-sm"
							/>
						)}
						{season !== undefined && <SeasonMenu slug={slug} season={season} />}
					</View>
				</View>
				{search ? (
					<P className="mt-3 text-sm text-slate-500 dark:text-slate-400">
						{t("show.searchResults", { query: search })}
					</P>
				) : null}
			</View>
		</View>
	);
};
