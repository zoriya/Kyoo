import SearchIcon from "@material-symbols/svg-400/rounded/search-fill.svg";
import { useRouter } from "expo-router";
import { useDeferredValue } from "react";
import { useTranslation } from "react-i18next";
import { Platform, useWindowDimensions, View } from "react-native";
import { InfiniteFetch, type QueryIdentifier, useMutation } from "~/data";
import type { SearchMovie, SearchSerie, Season, Show } from "~/models";
import { Button, Icon, Input, P, rem, Segmented, Spinner } from "~/primitives";
import { useQueryState } from "~/utils";
import { useImportShow } from "../admin/modals/steps/import-show";
import { PickShowStep, ShowItem } from "../admin/modals/steps/pick-show";
import { EmptyView } from "../empty-view";

export const SearchStep = ({
	onSelect,
}: {
	onSelect: (show: SearchMovie | SearchSerie) => void;
}) => {
	const { t } = useTranslation();
	const router = useRouter();
	const { height } = useWindowDimensions();
	const [query, setQuery] = useQueryState("q", "");
	const [kind, setKind] = useQueryState<"movie" | "serie">("kind", "movie");
	const search = useDeferredValue(query);

	const findExisting = useMutation((item: SearchMovie | SearchSerie) => ({
		method: "GET",
		path: ["api", "shows"],
		params: {
			filter: `kind eq ${kind} and (${Object.entries(item.externalId)
				.map(([k, v]) => `externalId:${k} eq "${v[0].dataId}"`)
				.join(" or ")})`,
			limit: 1,
		},
	}));

	return (
		<>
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
						{ label: t("admin.add.movies"), value: "movie" as const },
						{ label: t("admin.add.series"), value: "serie" as const },
					]}
				/>
			</View>
			{!search ? (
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
					query={
						PickShowStep.query(kind, search) as QueryIdentifier<
							SearchMovie | SearchSerie
						>
					}
					Empty={<EmptyView message={t("admin.add.noResults")} />}
					Render={({ item }) => (
						<ShowItem
							show={item}
							onSelect={async () => {
								if (findExisting.isPending) return;
								const { items } = (await findExisting.mutate(item)) as {
									items: Show[];
								};
								if (items.length) router.replace(`/${kind}s/${items[0].slug}`);
								else onSelect(item);
							}}
						/>
					)}
					Loader={ShowItem.Loader}
				/>
			)}
		</>
	);
};

export const ImportStep = ({
	show,
	onBack,
	onRetry,
	onSerie,
}: {
	show: SearchMovie | SearchSerie;
	onBack: () => void;
	onRetry: () => void;
	onSerie: (slug: string) => void;
}) => {
	const { t } = useTranslation();
	const router = useRouter();
	const request = useMutation((imported: Show) => ({
		method: "POST",
		path: ["api", `${imported.kind}s`, imported.slug, "requests"],
		body: {},
	}));
	const getSeasons = useMutation((slug: string) => ({
		method: "GET",
		path: ["api", "series", slug, "seasons"],
		params: { limit: 100 },
	}));
	const { error } = useImportShow(show, async (imported) => {
		if (imported.kind === "serie") {
			const { items } = (await getSeasons.mutate(imported.slug)) as {
				items: Season[];
			};
			if (
				items.filter((x) => x.seasonNumber !== 0 && x.entriesCount > 0).length >
				1
			)
				return onSerie(imported.slug);
		}
		await request.mutate(imported);
		router.replace(imported.href);
	});

	return (
		<View className="items-center gap-4 px-6 py-10">
			{error ? (
				<>
					<P className="text-center text-red-500">{error}</P>
					<View className="flex-row gap-2">
						<Button text={t("player.back")} onPress={onBack} />
						<Button text={t("errors.try-again")} onPress={onRetry} />
					</View>
				</>
			) : (
				<>
					<Spinner />
					<P>{t("requests.importing", { name: show.name })}</P>
				</>
			)}
		</View>
	);
};
