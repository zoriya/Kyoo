import Add from "@material-symbols/svg-400/rounded/add-fill.svg";
import OpenInNew from "@material-symbols/svg-400/rounded/open_in_new-fill.svg";
import SearchIcon from "@material-symbols/svg-400/rounded/search-fill.svg";
import { useRouter } from "expo-router";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, useWindowDimensions, View } from "react-native";
import { InfiniteFetch, type QueryIdentifier, useMutation } from "~/data";
import { type KImage, SearchMovie, SearchSerie, Show } from "~/models";
import {
	Icon,
	IconButton,
	Input,
	Link,
	Modal,
	P,
	PosterBackground,
	rem,
	Segmented,
	Skeleton,
	Spinner,
	SubP,
} from "~/primitives";
import { cn, getDisplayDate, useQueryState } from "~/utils";
import { EmptyView } from "../empty-view";

const SearchResultItem = ({
	name,
	subtitle,
	poster,
	externalHref,
	onSelect,
	isPending,
	disabled,
}: {
	name: string;
	subtitle: string | null;
	poster: KImage | null;
	externalHref: string | null;
	onSelect: () => void;
	isPending: boolean;
	disabled?: boolean;
}) => {
	return (
		<Pressable
			onPress={onSelect}
			disabled={isPending || disabled}
			className="group p-1 outline-0"
		>
			<PosterBackground
				src={poster}
				quality="medium"
				className="w-full rounded-[10px] shadow-lg shadow-black/20 ring-highlight transition-shadow group-highlighted:ring-3"
			>
				{isPending && (
					<View className="absolute inset-0 items-center justify-center bg-black/50">
						<Spinner />
					</View>
				)}
				{externalHref && (
					<IconButton
						icon={OpenInNew}
						as={Link}
						href={externalHref}
						className="absolute top-1.5 right-1.5 bg-slate-950/50 highlighted:bg-slate-950/70"
						iconClassName="h-4.5 w-4.5 fill-slate-50 dark:fill-slate-50"
					/>
				)}
			</PosterBackground>
			<P
				numberOfLines={2}
				className="mt-2.5 text-sm leading-5 font-semibold text-slate-900 transition-colors dark:text-slate-100 group-highlighted:text-link!"
			>
				{name}
			</P>
			{subtitle && <SubP className="mt-0.5 text-xs">{subtitle}</SubP>}
		</Pressable>
	);
};

SearchResultItem.Loader = () => {
	return (
		<View className="w-full p-1">
			<View className="aspect-2/3 w-full overflow-hidden rounded-[10px]">
				<Skeleton variant="custom" className="h-full w-full" />
			</View>
			<Skeleton className="mt-2.5" />
			<Skeleton className="w-1/2" />
		</View>
	);
};

const AddHeader = ({
	query,
	setQuery,
	kind,
	setKind,
	allowLibrary,
	className,
}: {
	query: string;
	setQuery: (q: string) => void;
	kind: "library" | "movie" | "serie";
	setKind: (k: "library" | "movie" | "serie") => void;
	allowLibrary: boolean;
	className?: string;
}) => {
	const { t } = useTranslation();

	return (
		<View
			className={cn(
				"flex-wrap gap-3 pt-1 pb-4 sm:flex-row sm:items-center",
				className,
			)}
		>
			<Input
				value={query}
				onChangeText={setQuery}
				placeholder={t("admin.add.searchPlaceholder")}
				left={<Icon icon={SearchIcon} className="mr-2 h-5 w-5" />}
				containerClassName="min-w-60 flex-1 rounded-full py-2"
				className="text-sm"
			/>
			<Segmented
				value={kind}
				setValue={setKind}
				options={[
					...(allowLibrary
						? [{ label: t("admin.add.library"), value: "library" as const }]
						: []),
					{ label: t("admin.add.movies"), value: "movie" as const },
					{ label: t("admin.add.series"), value: "serie" as const },
				]}
			/>
		</View>
	);
};

export const AddPage = ({
	title,
	icon,
	allowLibrary,
	initialKind,
	onSearchSelect,
	videos = [],
	disabled,
}: {
	title?: string;
	icon?: Icon;
	allowLibrary: boolean;
	initialKind?: "movie" | "serie" | "library";
	onSearchSelect?: (item: SearchMovie | SearchSerie) => Promise<void>;
	videos: {
		id: string;
		episodes: { season: number | null; episode: number }[];
	}[];
	disabled?: boolean;
}) => {
	const { t } = useTranslation();
	const router = useRouter();
	const { height } = useWindowDimensions();
	const [query, setQuery] = useQueryState("q", "");
	const [kind, setKind] = useQueryState<"movie" | "serie" | "library">(
		"kind",
		initialKind ?? (allowLibrary ? "library" : "movie"),
	);
	const [selected, setSelected] = useState<string | null>(null);
	const listQuery = useDeferredValue(query);

	const addShow = useMutation((item: SearchMovie | SearchSerie) => ({
		method: "POST",
		path: ["scanner", kind === "movie" ? "movies" : "series"],
		body: {
			title: item.name,
			year:
				"airDate" in item
					? item.airDate?.getFullYear()
					: item.startAir?.getFullYear(),
			externalId: Object.fromEntries(
				Object.entries(item.externalId).map(([k, v]) => [k, v[0].dataId]),
			),
			videos: videos,
		},
	}));
	const matchExisting = useMutation((item: Show) => ({
		method: "PUT",
		path: ["api", "videos", "link"],
		body: videos.map((x) => ({
			id: x.id,
			for:
				item.kind === "serie"
					? x.episodes.map((ep) => {
							if (!ep.season) return { serie: item.slug, special: ep.episode };
							return {
								serie: item.slug,
								season: ep.season,
								episode: ep.episode,
							};
						})
					: [{ movie: item.slug }],
		})),
		invalidate: ["api", "videos", "unmatched"],
	}));

	// the header lives outside the list so a refetch never remounts its input
	return (
		<Modal
			icon={icon ?? Add}
			title={title ?? t("admin.add.title")}
			scroll={false}
		>
			<AddHeader
				query={query}
				setQuery={setQuery}
				kind={kind}
				setKind={setKind}
				allowLibrary={allowLibrary}
				className="px-6"
			/>
			{kind !== "library" && listQuery.length === 0 ? (
				<P className="self-center py-8 text-center">
					{t("admin.add.typeToSearch")}
				</P>
			) : (
				<InfiniteFetch
					style={
						Platform.OS === "web" ? undefined : { maxHeight: height * 0.7 }
					}
					layout={{
						layout: "grid",
						gap: 8,
						numColumns: { xs: 2, sm: 3, md: 4 },
						size: rem(50),
					}}
					// the modal's margin
					contentContainerStyle={{ paddingLeft: rem(6), paddingRight: rem(6) }}
					query={
						(kind === "library"
							? AddPage.libraryQuery(listQuery)
							: AddPage.query(kind, listQuery)) as QueryIdentifier<
							SearchMovie | SearchSerie | Show
						>
					}
					Empty={<EmptyView message={t("admin.add.noResults")} />}
					Render={({ item }) => (
						<SearchResultItem
							name={item.name}
							subtitle={getDisplayDate(item)}
							poster={
								typeof item.poster === "string"
									? {
											id: item.poster,
											source: item.poster,
											blurhash: "",
											low: item.poster,
											medium: item.poster,
											high: item.poster,
										}
									: item.poster
							}
							externalHref={
								item.kind.startsWith("search")
									? Object.values(item.externalId)
											.flatMap((ids) => ids.map((x) => x.link))
											.filter((x) => x)[0]
									: null
							}
							onSelect={async () => {
								setSelected(item.id);
								if (item.kind.startsWith("search")) {
									if (onSearchSelect)
										await onSearchSelect(item as SearchMovie | SearchSerie);
									else await addShow.mutate(item as SearchMovie | SearchSerie);
								} else {
									await matchExisting.mutate(item as Show);
								}
								setSelected(null);
								if (router.canGoBack()) router.back();
							}}
							isPending={selected === item.id}
							disabled={disabled}
						/>
					)}
					Loader={SearchResultItem.Loader}
				/>
			)}
		</Modal>
	);
};

AddPage.query = (
	kind: "movie" | "serie",
	query: string,
): QueryIdentifier<SearchMovie | SearchSerie> => ({
	schema: kind === "movie" ? SearchMovie : SearchSerie,
	path: ["scanner", kind === "movie" ? "movies" : "series"],
	params: {
		query: query,
	},
	infinite: true,
	cancelPrevious: true,
});

AddPage.libraryQuery = (query: string): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", "shows"],
	params: {
		query: query,
	},
	infinite: true,
	cancelPrevious: true,
});
