import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { EntryBox, entryDisplayNumber } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import { ItemGrid } from "~/components/items";
import type { QueryIdentifier } from "~/data";
import { Entry } from "~/models";
import { showImages } from "~/models/utils/images";
import { Button, Link, P } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { EmptyView } from "~/ui/empty-view";
import { useSetting } from "~/ui/settings/base";
import { useSetHero } from "~/ui/tv-hero";
import { EntryList } from "./entry-list";
import { Header } from "./genre";
import { entryHero } from "./hero-details";

export const NextupList = () => {
	const { t } = useTranslation();
	const account = useAccount();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const [selected, setSelected] = useState<EntrySelectEntry | null>(null);
	const setHero = useSetHero();

	if (!account) {
		return (
			<Header title={t("home.watchlist")}>
				<View className="items-center justify-center px-4">
					<P>{t("home.watchlistLogin")}</P>
					<Button
						as={Link}
						href={Platform.OS === "web" ? "/login" : "/server"}
						text={t("login.login")}
						className="my-4 w-full max-w-md"
					/>
				</View>
			</Header>
		);
	}

	return (
		<>
			<Header title={t("home.watchlist")}>
				<EntryList
					extraData={preferOriginal}
					query={NextupList.query()}
					layout={{ ...ItemGrid.layout, layout: "horizontal" }}
					Empty={<EmptyView message={t("home.none")} className="py-6" />}
					Render={({ item }) => (
						<EntryBox
							onFocus={() => setHero(entryHero(item, preferOriginal))}
							id={item.id}
							kind={item.kind}
							slug={item.slug}
							serieSlug={item.show!.slug}
							name={`${item.show!.name} ${entryDisplayNumber(item)}`}
							description={item.name}
							thumbnail={
								item.thumbnail ??
								showImages(item.show!, preferOriginal).thumbnail
							}
							href={item.href}
							watchedPercent={item.progress?.percent ?? 0}
							videos={item.videos}
							onSelectVideos={() =>
								setSelected({
									displayNumber: entryDisplayNumber(item),
									name: item.name,
									videos: item.videos,
								})
							}
						/>
					)}
					Loader={EntryBox.Loader}
				/>
			</Header>
			<EntrySelect entry={selected} onClose={() => setSelected(null)} />
		</>
	);
};

NextupList.query = (): QueryIdentifier<Entry> => ({
	schema: Entry,
	infinite: true,
	path: ["api", "profiles", "me", "nextup"],
	params: {
		limit: 10,
		with: ["nextEntry"],
	},
});
