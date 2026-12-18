import { useController } from "@data-client/react";
import Theme from "@material-symbols/svg-400/outlined/dark_mode.svg";
import Language from "@material-symbols/svg-400/outlined/language.svg";
import Android from "@material-symbols/svg-400/rounded/android.svg";
import OpenInNew from "@material-symbols/svg-400/rounded/open_in_new.svg";
import Public from "@material-symbols/svg-400/rounded/public.svg";
import { useTranslation } from "react-i18next";
import { Uniwind, useUniwind } from "uniwind";
import { Link, Segmented, Select } from "~/primitives";
import { supportedLanguages } from "~/providers/translations.compile";
import { useLanguageName } from "~/track-utils";
import { PrefButton, Preference, SettingsContainer } from "./base";

export const GeneralSettings = () => {
	const { t, i18n } = useTranslation();
	const ctrl = useController();
	const theme = useUniwind();
	const getLanguageName = useLanguageName();

	return (
		<SettingsContainer title={t("settings.general.label")}>
			<Preference
				icon={Theme}
				label={t("settings.general.theme.label")}
				description={t("settings.general.theme.description")}
			>
				<Segmented
					options={(["auto", "light", "dark"] as const).map((x) => ({
						label: t(`settings.general.theme.${x}`),
						value: x,
					}))}
					value={
						theme.hasAdaptiveThemes
							? ("auto" as const)
							: (theme.theme as "light" | "dark")
					}
					setValue={(value) =>
						Uniwind.setTheme(value === "auto" ? "system" : value)
					}
					className="bg-background"
				/>
			</Preference>
			<Preference
				icon={Language}
				label={t("settings.general.language.label")}
				description={t("settings.general.language.description")}
			>
				<Select
					label={t("settings.general.language.label")}
					value={i18n.resolvedLanguage!}
					onValueChange={(value) => {
						i18n.changeLanguage(value);
						ctrl.resetEntireStore();
					}}
					values={supportedLanguages}
					getLabel={(key) => getLanguageName(key) ?? key}
				/>
			</Preference>
		</SettingsContainer>
	);
};

export const About = () => {
	const { t } = useTranslation();

	return (
		<SettingsContainer title={t("settings.about.label")}>
			<Preference
				icon={Public}
				label={t("settings.about.git.label")}
				description={t("settings.about.git.description")}
			>
				<PrefButton
					as={Link}
					href="https://github.com/zoriya/kyoo"
					text="GitHub"
					ricon={OpenInNew}
				/>
			</Preference>
			<Preference
				icon={Android}
				label={t("settings.about.android-app.label")}
				description={t("settings.about.android-app.description")}
			>
				<PrefButton
					as={Link}
					href="https://github.com/zoriya/kyoo/releases/latest/download/kyoo.apk"
					text={t("navbar.download")}
					ricon={OpenInNew}
				/>
			</Preference>
		</SettingsContainer>
	);
};
