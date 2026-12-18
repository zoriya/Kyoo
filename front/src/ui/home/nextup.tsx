import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { EntryBox, entryDisplayNumber, entryMap } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import { ItemGrid } from "~/components/items";
import type { QueryIdentifier } from "~/data";
import { Entry } from "~/models";
import { Button, Link, P } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { EmptyView } from "~/ui/empty-view";
import { useSetting } from "~/ui/settings/base";
import { useSetHero } from "~/ui/tv-hero";
import { CardRow } from "./card-row";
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
				<View className="items-center justify-center px-4 tv:items-start tv:px-9">
					<P>{t("home.watchlistLogin")}</P>
					<Button
						as={Link}
						href={Platform.OS === "web" ? "/login" : "/server"}
						text={t("login.login")}
						onFocus={() => setHero(undefined)}
						className="my-4 w-full max-w-md"
					/>
				</View>
			</Header>
		);
	}

	return (
		<>
			<Header title={t("home.watchlist")}>
				<CardRow
					extraData={preferOriginal}
					query={NextupList.query()}
					layout={{ ...ItemGrid.layout, layout: "horizontal" }}
					Empty={<EmptyView message={t("home.none")} className="py-6" />}
					Render={({ item }) => (
						<EntryBox
							onFocus={() => setHero(entryHero(item, preferOriginal))}
							{...entryMap(item, preferOriginal)}
							onSelectVideos={(download) =>
								setSelected({
									displayNumber: entryDisplayNumber(item),
									name: item.name,
									videos: item.videos!,
									download,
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
