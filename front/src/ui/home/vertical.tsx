import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { ItemList, itemMap } from "~/components/items";
import {
	OfflineBoundary,
	OfflineView,
	type QueryIdentifier,
	useInfiniteDLE,
} from "~/data";
import { Show } from "~/models";
import { useSetting } from "~/ui/settings/base";
import { Header } from "./genre";
import { RecommendedRow } from "./recommended";

export const VerticalRecommended = () => {
	const { t } = useTranslation();

	if (Platform.isTV)
		return <RecommendedRow query={VerticalRecommended.query()} />;
	return (
		<OfflineBoundary
			fallback={(retry) => (
				<View>
					<Header title={t("home.recommended")} />
					<OfflineView retry={retry} />
				</View>
			)}
		>
			<VerticalList />
		</OfflineBoundary>
	);
};

const VerticalList = () => {
	const { t } = useTranslation();
	const { items, isFetching } = useInfiniteDLE(VerticalRecommended.query());
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");

	return (
		<View>
			<Header title={t("home.recommended")} />
			<View className="mx-2 flex-1 gap-2">
				{isFetching && !items.length
					? [...Array(3)].map((_, i) => <ItemList.Loader key={i} />)
					: items.map((x) => (
							<ItemList
								key={x.slug}
								{...itemMap(x, preferOriginal)}
								scrollSnapAlign="start"
							/>
						))}
			</View>
		</View>
	);
};

VerticalRecommended.query = (): QueryIdentifier<Show> => ({
	schema: Show,
	infinite: true,
	path: ["api", "shows"],
	params: {
		sort: "random",
		limit: Platform.isTV ? 20 : 3,
	},
});
