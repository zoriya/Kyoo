import OpenInNew from "@material-symbols/svg-400/rounded/open_in_new-fill.svg";
import SearchIcon from "@material-symbols/svg-400/rounded/search-fill.svg";
import { useDeferredValue } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, useWindowDimensions, View } from "react-native";
import { InfiniteFetch, type QueryIdentifier } from "~/data";
import { type KImage, SearchMovie, SearchSerie, Show } from "~/models";
import {
	Icon,
	IconButton,
	Input,
	Link,
	P,
	PosterBackground,
	rem,
	Segmented,
	Skeleton,
	SubP,
} from "~/primitives";
import { getDisplayDate, useQueryState } from "~/utils";
import { EmptyView } from "../../../empty-view";
import { LinkStepper } from "./stepper";

export type PickedShow = Show | SearchMovie | SearchSerie;

export const PickShowStep = ({
	initialKind,
	onSelect,
}: {
	initialKind?: "movie" | "serie";
	onSelect: (show: PickedShow) => void;
}) => {
	const { t } = useTranslation();
	const { height } = useWindowDimensions();
	const [query, setQuery] = useQueryState("q", "");
	const [kind, setKind] = useQueryState<"movie" | "serie" | "library">(
		"kind",
		initialKind ?? "library",
	);
	const search = useDeferredValue(query);

	return (
		<>
			<LinkStepper step={0} files={kind === "movie"} />
			<View className="flex-wrap gap-3 px-6 pt-1 pb-4 sm:flex-row sm:items-center">
				<Input
					value={query}
					onChangeText={setQuery}
					placeholder={t("admin.add.searchPlaceholder")}
					left={<Icon icon={SearchIcon} className="mr-2 h-5 w-5" />}
					containerClassName="w-full min-w-60 rounded-full py-2 sm:w-auto sm:flex-1"
					className="text-sm"
				/>
				<Segmented
					value={kind}
					setValue={setKind}
					options={[
						{ label: t("admin.add.library"), value: "library" as const },
						{ label: t("admin.add.movies"), value: "movie" as const },
						{ label: t("admin.add.series"), value: "serie" as const },
					]}
				/>
			</View>
			{kind !== "library" && search.length === 0 ? (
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
					contentContainerStyle={{ paddingLeft: rem(6), paddingRight: rem(6) }}
					query={PickShowStep.query(kind, search)}
					Empty={<EmptyView message={t("admin.add.noResults")} />}
					Render={({ item }) => (
						<ShowItem show={item} onSelect={() => onSelect(item)} />
					)}
					Loader={ShowItem.Loader}
				/>
			)}
		</>
	);
};

PickShowStep.query = (
	kind: "movie" | "serie" | "library",
	query: string,
): QueryIdentifier<PickedShow> => ({
	schema:
		kind === "library" ? Show : kind === "movie" ? SearchMovie : SearchSerie,
	path: kind === "library" ? ["api", "shows"] : ["scanner", `${kind}s`],
	params: { query },
	infinite: true,
	cancelPrevious: true,
});

export const toImage = (poster: KImage | string | null): KImage | null =>
	typeof poster === "string"
		? {
				id: poster,
				source: poster,
				blurhash: "",
				low: poster,
				medium: poster,
				high: poster,
			}
		: poster;

export const ShowItem = ({
	show,
	onSelect,
}: {
	show: PickedShow;
	onSelect: () => void;
}) => {
	const externalHref =
		show.kind === "search-movie" || show.kind === "search-serie"
			? Object.values(show.externalId)
					.flatMap((ids) => ids.map((x) => x.link))
					.filter((x) => x)[0]
			: null;

	return (
		<Pressable onPress={onSelect} className="group p-1 outline-0">
			<PosterBackground
				src={toImage(show.poster)}
				quality="medium"
				className="w-full rounded-[10px] shadow-lg shadow-black/20 ring-highlight transition-shadow group-highlighted:ring-3"
			>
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
				{show.name}
			</P>
			{getDisplayDate(show) && (
				<SubP className="mt-0.5 text-xs">{getDisplayDate(show)}</SubP>
			)}
		</Pressable>
	);
};

ShowItem.Loader = () => {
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
