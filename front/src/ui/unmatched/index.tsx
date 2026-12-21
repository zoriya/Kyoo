import { schema } from "@data-client/rest";
import Check from "@material-symbols/svg-400/rounded/check.svg";
import MoreVert from "@material-symbols/svg-400/rounded/more_vert.svg";
import MovieInfo from "@material-symbols/svg-400/rounded/movie_info.svg";
import Play from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import Refresh from "@material-symbols/svg-400/rounded/refresh.svg";
import Search from "@material-symbols/svg-400/rounded/search-fill.svg";
import { Suspense, useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
	InfiniteView,
	type QueryIdentifier,
	useDLE,
	useInfiniteFetch,
	useMutation,
} from "~/data";
import { Paged, ScanRequest, Video } from "~/models";
import {
	Button,
	HR,
	Icon,
	IconButton,
	Input,
	Link,
	Menu,
	P,
	PressableFeedback,
	rem,
	Skeleton,
	SubP,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { cn, useQueryState } from "~/utils";
import { Badge } from "../admin/users";
import { EmptyView } from "../empty-view";
import { NeedPermission } from "../need-permission";

const FileRow = ({
	item,
	scanStatus,
}: {
	item: Video;
	scanStatus: ScanRequest | null;
}) => {
	const { t } = useTranslation();
	const [menuOpen, setMenuOpen] = useState(false);
	const episodes = item.guess.episodes;
	const status = scanStatus?.status;

	return (
		<View className="flex-row items-center gap-3.5 px-5 py-3">
			<IconButton
				icon={Play}
				as={Link}
				href={`/watch/${item.id}`}
				className="h-10 w-10 items-center justify-center bg-slate-500/15"
				iconClassName="h-4.5 w-4.5 fill-link dark:fill-link"
				{...tooltip(t("show.play"))}
			/>
			<View className="min-w-0 flex-1 gap-0.5">
				<P className="text-sm font-semibold wrap-anywhere text-slate-900 dark:text-slate-50">
					{item.path.split("/").pop()}
				</P>
				<SubP numberOfLines={1} className="text-[12.5px]">
					{item.path.split("/").slice(0, -1).join("/")}
				</SubP>
				{status === "failed" && scanStatus?.error && (
					<SubP
						numberOfLines={2}
						className="text-xs text-rose-600 dark:text-rose-300"
					>
						{scanStatus.error.message}
					</SubP>
				)}
			</View>
			<View className="shrink flex-row flex-wrap justify-end gap-1.5">
				{episodes.map((x) => (
					<Badge
						key={`${x.season}-${x.episode}`}
						text={
							x.season !== null
								? `S${x.season}:E${x.episode}`
								: t("admin.unmatched.episode", { number: x.episode })
						}
						className="bg-slate-500/20"
					/>
				))}
				{episodes.some((x) => x.season === null) && (
					<Badge
						text={t("admin.unmatched.season-unknown")}
						className="bg-amber-500/20"
						textClassName="text-amber-700 dark:text-amber-200"
					/>
				)}
				{item.version > 1 && (
					<Badge text={`v${item.version}`} className="bg-slate-500/20" />
				)}
			</View>
			{status && (
				<Badge
					text={t(`admin.unmatched.status-${status}`)}
					className={cn(
						status === "failed" && "bg-rose-500/20",
						status === "running" && "bg-accent/25",
						status === "pending" && "bg-slate-500/20",
					)}
					textClassName={cn(
						status === "failed" && "text-rose-700 dark:text-rose-200",
						status === "running" && "text-accent dark:text-purple-200",
					)}
				/>
			)}
			<Menu
				Trigger={IconButton}
				icon={MoreVert}
				isOpen={menuOpen}
				setOpen={setMenuOpen}
				{...tooltip(t("misc.more"))}
			>
				<Menu.Item
					label={t("admin.unmatched.match")}
					icon={Search}
					href={`/admin/match/${item.id}?q=${item.guess.title}`}
				/>
				<HR />
				<Menu.Item
					label={t("home.episodeMore.mediainfo")}
					icon={MovieInfo}
					href={`/info/${item.id}`}
				/>
			</Menu>
		</View>
	);
};

// files of the same guess are matched together, like the scanner sees them
const GuessGroup = ({
	title,
	videos,
	scanMap,
}: {
	title: string;
	videos: Video[];
	scanMap: Map<string, ScanRequest>;
}) => {
	const { t } = useTranslation();
	return (
		<View className="mb-4 overflow-hidden rounded-2xl bg-card">
			<View className="flex-row flex-wrap items-center gap-3 border-b border-outline px-5 py-3.5">
				<View className="min-w-48 flex-1 gap-0.5">
					<SubP className="text-xs font-semibold tracking-widest uppercase">
						{t("admin.unmatched.guess")}
					</SubP>
					<P className="font-semibold text-slate-900 dark:text-slate-50">
						{title}
					</P>
				</View>
				<SubP className="text-[13px]">
					{t("admin.unmatched.files", { count: videos.length })}
				</SubP>
				<Button
					as={Link}
					href={
						videos.length > 1
							? `/admin/match-all?title=${encodeURIComponent(title)}&q=${title}`
							: `/admin/match/${videos[0].id}?q=${title}`
					}
					text={
						videos.length > 1
							? t("admin.unmatched.match-all", { count: videos.length })
							: t("admin.unmatched.match")
					}
					className="px-4 py-2"
					textClassName="text-[13px] font-semibold text-slate-50 dark:text-slate-50"
				/>
			</View>
			{videos.map((x) => (
				<FileRow key={x.id} item={x} scanStatus={scanMap.get(x.id) ?? null} />
			))}
		</View>
	);
};

const statuses = ["failed", "pending", "running"] as const;

const UnmatchedList = ({
	source,
	scanData,
}: {
	source?: ReturnType<typeof useInfiniteFetch<Video>>;
	scanData: ScanRequest[] | undefined;
}) => {
	const { t } = useTranslation();
	const [search, setSearch] = useQueryState("q", "");
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });
	const [status, setStatus] = useState<(typeof statuses)[number] | null>(null);
	const rescan = useMutation(() => ({
		method: "PUT",
		path: ["scanner", "scan"],
	}));

	const scanMap = useMemo(() => {
		const map = new Map<string, ScanRequest>();
		for (const request of scanData ?? []) {
			for (const videoId of request.videos) map.set(videoId, request);
		}
		return map;
	}, [scanData]);
	const groups = useMemo(() => {
		if (!source) return undefined;
		const ret = new Map<string, Video[]>();
		for (const x of source.items) {
			if (status && scanMap.get(x.id)?.status !== status) continue;
			ret.set(x.guess.title, [...(ret.get(x.guess.title) ?? []), x]);
		}
		return [...ret].map(([title, videos]) => ({ id: title, title, videos }));
	}, [source, status, scanMap]);

	return (
		<InfiniteView
			source={{
				fetchNextPage: () => false,
				hasNextPage: false,
				isFetching: !source,
				refetch: () => {},
				isRefetching: false,
				...source,
				items: groups,
			}}
			layout={{ layout: "vertical", numColumns: 1, size: rem(60), gap: 0 }}
			contentContainerStyle={{ paddingLeft: padding, paddingRight: padding }}
			Header={
				<View className="flex-row flex-wrap items-center gap-2.5 pt-6 pb-6">
					<Input
						value={search}
						onChangeText={setSearch}
						placeholder={t("admin.unmatched.search")}
						left={<Icon icon={Search} className="mr-2 h-5 w-5" />}
						containerClassName="w-80 max-w-full rounded-full py-2"
						className="text-sm"
					/>
					{statuses.map((x) => (
						<PressableFeedback
							key={x}
							onPress={() => setStatus(status === x ? null : x)}
							role="checkbox"
							aria-checked={status === x}
							className={cn(
								"h-9 justify-center rounded-full border px-3.5 outline-0",
								"ring-highlight transition-colors focus-visible:ring-3",
								status === x
									? "border-accent bg-selected highlighted:bg-selected-highlight"
									: "border-outline highlighted:bg-slate-500/15",
							)}
						>
							<P className="text-[13px] font-medium">
								{`${t(`admin.unmatched.status-${x}`)} · ${
									scanData?.filter((r) => r.status === x).length ?? 0
								}`}
							</P>
						</PressableFeedback>
					))}
					<View className="flex-1" />
					<Button
						text={t("admin.unmatched.rescan")}
						icon={Refresh}
						onPress={async () => {
							await rescan.mutate();
						}}
						className="h-10 border border-outline bg-transparent pr-4 pl-3.5 highlighted:bg-slate-500/15"
						textClassName="text-sm font-medium text-slate-900 dark:text-slate-100"
						iconClassName="fill-slate-900 dark:fill-slate-100"
					/>
				</View>
			}
			Render={({ item }) => (
				<GuessGroup title={item.title} videos={item.videos} scanMap={scanMap} />
			)}
			Loader={() => (
				<View className="mb-4 h-40 rounded-2xl bg-card">
					<Skeleton className="m-5 h-5 w-1/3" />
				</View>
			)}
			Empty={
				<EmptyView
					icon={Check}
					title={t("admin.unmatched.empty")}
					message={t("admin.unmatched.empty-description")}
				/>
			}
		/>
	);
};

const UnmatchedFetch = (props: { scanData: ScanRequest[] | undefined }) => {
	const [search] = useQueryState("q", "");
	return (
		<UnmatchedList
			source={useInfiniteFetch(UnmatchedPage.query(useDeferredValue(search)))}
			{...props}
		/>
	);
};

const UnmatchedScans = () => {
	const { data } = useDLE(UnmatchedPage.scanQuery(), { returnError: true });
	return (
		<Suspense fallback={<UnmatchedList scanData={data?.items} />}>
			<UnmatchedFetch scanData={data?.items} />
		</Suspense>
	);
};

export const UnmatchedPage = () => {
	return (
		<NeedPermission permission="scanner.trigger">
			<UnmatchedScans />
		</NeedPermission>
	);
};

UnmatchedPage.query = (search?: string): QueryIdentifier<Video> => ({
	schema: Video,
	path: ["api", "videos", "unmatched"],
	params: {
		query: search,
		limit: 250,
	},
	infinite: true,
	cancelPrevious: true,
});

// the scanner sends every request in a single page
const ScanRequests = Object.assign(
	new schema.Object({ items: new schema.Array(ScanRequest) }),
	{ parser: Paged(ScanRequest.parser) },
);

UnmatchedPage.scanQuery = (): QueryIdentifier<{ items: ScanRequest[] }> => ({
	schema: ScanRequests,
	path: ["scanner", "scan"],
	refetchInterval: 5000,
});
