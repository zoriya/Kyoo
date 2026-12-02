import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ItemGrid, itemMap } from "~/components/items";
import type { QueryIdentifier } from "~/data";
import { type Movie, type Serie, Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { Chip, capitalize, P } from "~/primitives";
import { CardRow } from "~/ui/home/card-row";
import { useSetting } from "~/ui/settings/base";
import { useSetHero } from "~/ui/tv-hero";
import { PartOf } from "./part-of";
import { type DetailsItem, DetailsRow, detailsHero } from "./tv";
import { CastRow } from "./tv-cast";

const compactHero = (
	show: Show,
	preferOriginal: PreferOriginal,
	t: TFunction,
): DetailsItem => ({
	...detailsHero(show, preferOriginal, t),
	id: `${show.id}-compact`,
	name: "",
	logo: null,
});

export const CastSection = ({
	kind,
	show,
}: {
	kind: "serie" | "movie";
	show: Show;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	return (
		<DetailsRow title={t("show.cast")}>
			<CastRow
				kind={kind}
				slug={show.slug}
				onFocus={() => setHero(compactHero(show, preferOriginal, t))}
			/>
		</DetailsRow>
	);
};

export const AboutSection = ({ show }: { show: Show }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	const lines: [string, string[] | false | undefined][] = [
		[
			t("show.studios"),
			show.kind !== "collection" && show.studios?.map((x) => x.name),
		],
		[t("show.tags"), show.tags.map((x) => capitalize(x))],
	];

	return (
		<DetailsRow title={t("show.about")}>
			<View className="mx-10 gap-5">
				{show.genres.length > 0 && (
					<View className="flex-row flex-wrap gap-2.5">
						{show.genres.map((genre) => (
							<Chip
								key={genre}
								label={t(`genres.${genre}`)}
								href={`/browse?filter=genres has ${genre.toLowerCase()}`}
								outline
								onFocus={() => setHero(compactHero(show, preferOriginal, t))}
								className="border-slate-50/25 highlighted:scale-105 highlighted:border-accent"
							/>
						))}
					</View>
				)}
				<View className="max-w-225 gap-2">
					{lines.map(
						([title, values]) =>
							values &&
							values.length > 0 && (
								<View key={title} className="flex-row">
									<P className="w-24 font-headers font-semibold text-slate-400 dark:text-slate-400">
										{title}
									</P>
									<P className="flex-1 text-slate-300 dark:text-slate-300">
										{values.join(" · ")}
									</P>
								</View>
							),
					)}
				</View>
			</View>
		</DetailsRow>
	);
};

export const PartOfSection = ({ show }: { show: Movie | Serie }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	if (!show.collection) return null;
	const images = showImages(show.collection, preferOriginal);

	return (
		<DetailsRow title={t("show.partOfTitle")}>
			<PartOf
				name={show.collection.name}
				description={show.collection.description}
				banner={images.banner ?? show.collection.backdrop ?? images.thumbnail}
				href={show.collection.href}
				className="mx-10 h-50 w-155 flex-none highlighted:scale-105"
			/>
		</DetailsRow>
	);
};

export const CollectionItems = ({ collection }: { collection: Show }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero<DetailsItem>();

	return (
		<DetailsRow title={t("show.collectionItems")}>
			<CardRow
				query={CollectionItems.query(collection.slug)}
				extraData={preferOriginal}
				layout={{ ...ItemGrid.layout, layout: "horizontal" }}
				Render={({ item }) => (
					<ItemGrid
						{...itemMap(item, preferOriginal)}
						horizontal
						onFocus={() =>
							setHero({
								...detailsHero(item, preferOriginal, t),
								brand: null,
								chip: collection.name,
							})
						}
					/>
				)}
				Loader={() => <ItemGrid.Loader horizontal />}
			/>
		</DetailsRow>
	);
};

CollectionItems.query = (slug: string): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", "collections", slug, "shows"],
	params: {
		sort: ["airDate"],
	},
	infinite: true,
});
