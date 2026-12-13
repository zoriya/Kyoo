import { useState } from "react";
import { useTranslation } from "react-i18next";
import { EntryBox, entryDisplayNumber, entryMap } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import type { QueryIdentifier } from "~/data";
import { Entry } from "~/models";
import { EmptyView } from "~/ui/empty-view";
import { useSetting } from "~/ui/settings/base";
import { useSetHero } from "~/ui/tv-hero";
import { CardRow } from "./card-row";
import { Header } from "./genre";
import { entryHero } from "./hero-details";

export const NewsList = () => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "always");
	const [selected, setSelected] = useState<EntrySelectEntry | null>(null);
	const setHero = useSetHero();

	return (
		<>
			<Header title={t("home.news")}>
				<CardRow
					extraData={preferOriginal}
					query={NewsList.query()}
					layout={{ ...EntryBox.layout, layout: "horizontal" }}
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

NewsList.query = (): QueryIdentifier<Entry> => ({
	schema: Entry,
	infinite: true,
	path: ["api", "news"],
	params: {
		limit: 10,
	},
});
