import { useTranslation } from "react-i18next";
import { ItemGrid } from "~/components/items";
import { CardRow } from "~/ui/home/card-row";
import { EmptyView } from "../empty-view";
import { CharacterCard, Staff } from "./staff";

export const CastRow = ({
	kind,
	slug,
	onFocus,
}: {
	kind: "serie" | "movie";
	slug: string;
	onFocus: () => void;
}) => {
	const { t } = useTranslation();

	return (
		<CardRow
			query={Staff.query(kind, slug)}
			layout={{ ...ItemGrid.layout, layout: "horizontal" }}
			Empty={<EmptyView message={t("show.staff-none")} className="py-6" />}
			Render={({ item }) => (
				<CharacterCard
					href={`/staff/${item.staff!.slug}`}
					name={item.staff!.name}
					subtitle={
						item.character
							? t("show.staff-as", { character: item.character.name })
							: t(`show.staff-kind.${item.kind}`)
					}
					image={item.character?.image ?? item.staff!.image}
					badge={item.character?.image ? item.staff!.image : null}
					horizontal
					onFocus={onFocus}
				/>
			)}
			Loader={() => <CharacterCard.Loader horizontal />}
		/>
	);
};
