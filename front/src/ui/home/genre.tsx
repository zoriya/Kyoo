import { type ComponentProps, type ReactNode, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { ItemGrid, itemMap } from "~/components/items";
import {
	OfflineBoundary,
	type QueryIdentifier,
	useInfiniteFetch,
} from "~/data";
import { type Genre, Show } from "~/models";
import { A, H3, SubP } from "~/primitives";
import { useSetting } from "~/ui/settings/base";
import { fadeHeight, useSetHero } from "~/ui/tv-hero";
import { cn } from "~/utils";
import { CardRow } from "./card-row";
import { showHero } from "./hero-details";

export const Header = ({
	title,
	description,
	link,
	className,
	children,
}: {
	title: string;
	description?: string;
	link?: { href: string; label: string };
	className?: string;
	children?: ReactNode;
}) => {
	return (
		<View scrollSnapOffset={fadeHeight} className={className}>
			<View className="mt-8 mb-3 flex-row items-end gap-3 px-3 md:px-9 tv:mt-2 tv:mb-0 tv:ml-9 tv:px-0">
				<H3 className="text-2xl font-bold tv:text-xl">{title}</H3>
				{description && (
					<SubP className="mb-0.5 flex-1 max-sm:hidden tv:hidden">
						{description}
					</SubP>
				)}
				{link && !Platform.isTV && (
					<A
						href={link.href}
						className="mb-0.5 ml-auto"
						textClassName="text-sm font-semibold dark:text-purple-300"
					>
						{link.label}
					</A>
				)}
			</View>
			{children}
		</View>
	);
};

const GenreRow = ({
	genre,
	className,
}: {
	genre: Genre;
	className?: string;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero();

	return (
		<Header
			title={t(`genres.${genre}`)}
			link={{
				href: `/browse?filter=genres has ${genre}`,
				label: t("home.browse-genre", { genre: t(`genres.${genre}`) }),
			}}
			className={cn("pb-2", className)}
		>
			<CardRow
				extraData={preferOriginal}
				query={GenreGrid.query(genre)}
				layout={{ ...ItemGrid.layout, layout: "horizontal" }}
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

// genres without shows are not shown at all
const NonEmptyGenreRow = (props: ComponentProps<typeof GenreRow>) => {
	const { items } = useInfiniteFetch(GenreGrid.query(props.genre));
	return items.length ? <GenreRow {...props} /> : null;
};

export const GenreGrid = (props: ComponentProps<typeof GenreRow>) => {
	return (
		<OfflineBoundary fallback={() => <GenreRow {...props} />}>
			<Suspense fallback={<GenreRow {...props} />}>
				<NonEmptyGenreRow {...props} />
			</Suspense>
		</OfflineBoundary>
	);
};

GenreGrid.query = (genre: Genre): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "shows"],
	params: {
		filter: `genres has ${genre} and isAvailable eq true`,
		sort: "random",
		// Limit the initial numbers of items
		limit: Platform.isTV ? 20 : 10,
		ignoreInCollection: true,
		with: ["firstEntry", "nextEntry"],
	},
});
