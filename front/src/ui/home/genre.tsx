import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { ItemGrid, itemMap } from "~/components/items";
import type { QueryIdentifier } from "~/data";
import { type Genre, Show } from "~/models";
import { H3 } from "~/primitives";
import { EmptyView } from "~/ui/empty-view";
import { useSetting } from "~/ui/settings/base";
import { fadeHeight, useSetHero } from "~/ui/tv-hero";
import { CardRow } from "./card-row";
import { showHero } from "./hero-details";

export const Header = ({
	title,
	children,
}: {
	title: string;
	children?: ReactNode;
}) => {
	return (
		<View
			scrollSnapOffset={fadeHeight}
			// rows are mostly static, drawn from a texture they cost a single quad
			renderToHardwareTextureAndroid={Platform.isTV}
		>
			<H3 className="m-2 flex-row justify-between px-1 tv:mb-0 tv:ml-9">
				{title}
			</H3>
			{children}
		</View>
	);
};

export const GenreGrid = ({ genre }: { genre: Genre }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	return (
		<Header title={t(`genres.${genre}`)}>
			<CardRow
				extraData={preferOriginal}
				query={GenreGrid.query(genre)}
				layout={{ ...ItemGrid.layout, layout: "horizontal" }}
				Empty={<EmptyView message={t("home.none")} className="py-6" />}
				Render={({ item }) => (
					<ItemGrid
						{...itemMap(item, preferOriginal)}
						horizontal
						onFocus={() => setHero(showHero(item, preferOriginal, t))}
					/>
				)}
				Loader={() => <ItemGrid.Loader horizontal />}
			/>
		</Header>
	);
};

GenreGrid.query = (genre: Genre): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "shows"],
	params: {
		filter: `genres has ${genre}`,
		sort: "random",
		// Limit the initial numbers of items
		limit: Platform.isTV ? 20 : 10,
	},
});
