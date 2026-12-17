import Devices from "@material-symbols/svg-400/outlined/devices.svg";
import Download from "@material-symbols/svg-400/rounded/download.svg";
import Info from "@material-symbols/svg-400/rounded/info.svg";
import LinkIcon from "@material-symbols/svg-400/rounded/link.svg";
import Person from "@material-symbols/svg-400/rounded/person.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow.svg";
import SkipNext from "@material-symbols/svg-400/rounded/skip_next.svg";
import Tune from "@material-symbols/svg-400/rounded/tune.svg";
import Library from "@material-symbols/svg-400/rounded/video_library.svg";
import Warning from "@material-symbols/svg-400/rounded/warning.svg";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, View } from "react-native";
import { FocusGroup, H1, Icon, P, PressableFeedback } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { canDownload } from "~/ui/downloads/download";
import { AccountSettings, DangerZone } from "./account";
import { DownloadSettings } from "./downloads";
import { About, GeneralSettings } from "./general";
import { LibrarySettings } from "./library";
import { OidcSettings } from "./oidc";
import { ChapterSkipSettings, PlaybackSettings } from "./playback";
import { SessionsSettings } from "./sessions";

export const SettingsPage = () => {
	const { t } = useTranslation();
	const account = useAccount();

	const sections = [
		["general", t("settings.general.label"), Tune, GeneralSettings],
		account && [
			"library",
			t("settings.library.label"),
			Library,
			LibrarySettings,
		],
		account && [
			"playback",
			t("settings.playback.label"),
			PlayArrow,
			PlaybackSettings,
		],
		canDownload && [
			"downloads",
			t("settings.downloads.label"),
			Download,
			DownloadSettings,
		],
		account && [
			"chapterSkip",
			t("settings.playback.chapterSkip.label"),
			SkipNext,
			ChapterSkipSettings,
		],
		account && [
			"account",
			t("settings.account.label"),
			Person,
			AccountSettings,
		],
		account && [
			"sessions",
			t("settings.sessions.label"),
			Devices,
			SessionsSettings,
		],
		account && ["oidc", t("settings.oidc.label"), LinkIcon, OidcSettings],
		["about", t("settings.about.label"), Info, About],
		account && ["danger", t("settings.danger.label"), Warning, DangerZone],
	].filter((x) => !!x) as [string, string, Icon, ComponentType][];

	return (
		<FocusGroup autoFocus className="flex-1">
			<ScrollView
				snapToAlignment="item"
				focusable={false}
				contentContainerClassName="w-full max-w-300 self-center px-4 py-10 md:px-10"
			>
				<View className="gap-10 md:flex-row">
					<View className="w-55 gap-6 self-start md:sticky md:top-10 tv:hidden">
						<H1 className="text-4xl font-bold">{t("misc.settings")}</H1>
						{Platform.OS === "web" && (
							<View className="gap-0.5 max-md:hidden">
								{sections.map(([key, title, icon]) => (
									<PressableFeedback
										key={key}
										onPress={() =>
											document
												.getElementById(key)
												?.scrollIntoView({ behavior: "smooth" })
										}
										className="flex-row items-center gap-3 rounded-[10px] px-3.5 py-2.5 ring-highlight outline-0 focus-visible:ring-3 highlighted:bg-slate-500/15"
									>
										<Icon icon={icon} className="h-4.5 w-4.5" />
										<P className="text-sm font-medium">{title}</P>
									</PressableFeedback>
								))}
							</View>
						)}
					</View>
					<View className="min-w-0 flex-1 gap-10">
						{sections.map(([key, , , Section]) => (
							<View key={key} nativeID={key}>
								<Section />
							</View>
						))}
					</View>
				</View>
			</ScrollView>
		</FocusGroup>
	);
};
