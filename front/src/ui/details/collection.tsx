import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { itemMap } from "~/components/items";
import { ItemDetails } from "~/components/items/item-details";
import { InfiniteFetch, type QueryIdentifier } from "~/data";
import { Show } from "~/models";
import { rem } from "~/primitives";
import { useSetting } from "~/ui/settings/base";
import { useQueryState } from "~/utils";
import { useHeroHeight } from "../hero";
import { HeaderBackground, useScrollNavbar } from "../navbar";
import { Header, SvgWave } from "./header";

const sidePadding = rem(4);

const CollectionHeader = ({ slug }: { slug: string }) => {
	return (
		<View className="bg-background" style={{ marginHorizontal: -sidePadding }}>
			<Header kind="collection" slug={slug} />
			<SvgWave className="flex-1 shrink-0 fill-card" />
			{/* the gap between the wave and the first show */}
			<View className="h-4 bg-card" />
		</View>
	);
};

export const CollectionDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	const insets = useSafeAreaInsets();
	const { scrollHandler, headerProps } = useScrollNavbar({
		imageHeight: useHeroHeight(),
	});
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");

	return (
		<View className="flex-1 bg-card">
			<HeaderBackground {...headerProps} />
			<View className="flex-1">
				<InfiniteFetch
					extraData={preferOriginal}
					query={CollectionDetails.query(slug)}
					layout={ItemDetails.layout}
					Render={({ item }) => (
						<ItemDetails
							{...itemMap(item, preferOriginal)}
							tagline={item.tagline}
							description={item.description}
							genres={item.genres}
							playHref={item.kind !== "collection" ? item.playHref : null}
							videoSlug={
								item.kind === "movie" && item.videos?.length === 1
									? item.videos[0].slug
									: null
							}
						/>
					)}
					Loader={() => <ItemDetails.Loader />}
					Header={() => <CollectionHeader slug={slug} />}
					onScroll={scrollHandler}
					scrollEventThrottle={16}
					snapToAlignment="item"
					contentContainerStyle={{
						paddingHorizontal: sidePadding,
						paddingBottom: insets.bottom + rem(8),
					}}
				/>
			</View>
		</View>
	);
};

CollectionDetails.query = (slug: string): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", "collections", slug, "shows"],
	params: {
		sort: ["airDate"],
	},
	infinite: true,
});
