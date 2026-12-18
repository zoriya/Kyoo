import Collections from "@material-symbols/svg-400/rounded/collections_bookmark.svg";
import Translate from "@material-symbols/svg-400/rounded/translate.svg";
import { useTranslation } from "react-i18next";
import { PreferOriginal } from "~/models/utils/images";
import { Segmented, Switch } from "~/primitives";
import { Preference, SettingsContainer, useSetting } from "./base";

export const LibrarySettings = () => {
	const { t } = useTranslation();
	const [showCollectionItems, setShowCollectionItems] = useSetting(
		"showCollectionItems",
	)!;
	const [preferOriginal, setPreferOriginal] = useSetting("preferOriginal")!;

	return (
		<SettingsContainer title={t("settings.library.label")}>
			<Preference
				icon={Collections}
				label={t("settings.library.showCollectionItems.label")}
				description={t("settings.library.showCollectionItems.description")}
			>
				<Switch
					label={t("settings.library.showCollectionItems.label")}
					value={showCollectionItems}
					setValue={setShowCollectionItems}
				/>
			</Preference>
			<Preference
				icon={Translate}
				label={t("settings.library.preferOriginal.label")}
				description={t("settings.library.preferOriginal.description")}
			>
				<Segmented
					options={PreferOriginal.options.map((x) => ({
						label: t(`settings.library.preferOriginal.${x}`),
						value: x,
					}))}
					value={preferOriginal}
					setValue={setPreferOriginal}
					className="bg-background"
				/>
			</Preference>
		</SettingsContainer>
	);
};
