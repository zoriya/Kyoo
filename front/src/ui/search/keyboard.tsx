import Backspace from "@material-symbols/svg-400/rounded/backspace-fill.svg";
import Mic from "@material-symbols/svg-400/rounded/mic-fill.svg";
import Search from "@material-symbols/svg-400/rounded/search-fill.svg";
import SpaceBar from "@material-symbols/svg-400/rounded/space_bar-fill.svg";
import { getLocales } from "expo-localization";
import {
	useSpeechRecognitionEvent,
	ExpoSpeechRecognitionModule as Voice,
} from "expo-speech-recognition";
import { type ComponentProps, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { FocusGroup, Icon, P, PressableFeedback } from "~/primitives";
import { cn } from "~/utils";

const keys = [..."abcdefghijklmnopqrstuvwxyz1234567890"];

const Key = ({
	text,
	icon,
	wide,
	className,
	...props
}: {
	text?: string;
	icon?: ComponentProps<typeof Icon>["icon"];
	wide?: boolean;
} & ComponentProps<typeof PressableFeedback>) => (
	<PressableFeedback
		role="button"
		className={cn(
			"group h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-slate-50/8",
			"highlighted:scale-110 highlighted:bg-accent highlighted:shadow-lg highlighted:shadow-black/45",
			wide && "w-23.5",
			className,
		)}
		{...props}
	>
		{icon ? (
			<Icon
				icon={icon}
				className="fill-slate-200 dark:fill-slate-200 group-highlighted:fill-slate-50"
			/>
		) : (
			<P
				className={cn(
					"font-headers font-semibold text-slate-200 dark:text-slate-200 group-highlighted:text-slate-50",
					!wide && "text-lg",
				)}
			>
				{text}
			</P>
		)}
	</PressableFeedback>
);

export const SearchKeyboard = ({
	value,
	onChange,
	onFocus,
}: {
	value: string;
	onChange: (value: string) => void;
	onFocus?: () => void;
}) => {
	const { t, i18n } = useTranslation();
	const [listening, setListening] = useState(false);
	useSpeechRecognitionEvent("start", () => setListening(true));
	useSpeechRecognitionEvent("end", () => setListening(false));
	useSpeechRecognitionEvent("result", (e) => {
		if (e.results[0]?.transcript) onChange(e.results[0].transcript);
	});

	return (
		<FocusGroup autoFocus className="w-90 pt-12 pr-6 pl-10">
			<View className="h-13 flex-row items-center gap-2.5 rounded-full bg-slate-50/12 pr-1 pl-4">
				<Icon icon={Search} className="fill-slate-300 dark:fill-slate-300" />
				<P
					numberOfLines={1}
					className={cn(
						"flex-1 font-headers text-xl font-semibold text-slate-50 dark:text-slate-50",
						!value &&
							"font-sans text-base font-normal text-slate-400 dark:text-slate-400",
					)}
				>
					{value || t("navbar.search")}
				</P>
				{Voice.isRecognitionAvailable() && (
					<Key
						icon={Mic}
						aria-label={t("search.voice")}
						className={cn("rounded-full", listening && "bg-accent")}
						onPress={async () => {
							if (listening) return Voice.stop();
							const { granted } = await Voice.requestPermissionsAsync();
							if (!granted) return;
							// on-device language packs are region qualified (`en-GB`), a bare `en` matches none
							const lang = i18n.language.includes("-")
								? i18n.language
								: (getLocales().find((x) => x.languageCode === i18n.language)
										?.languageTag ?? getLocales()[0]?.languageTag);
							Voice.start({ lang, interimResults: true });
						}}
						onFocus={onFocus}
					/>
				)}
			</View>
			<View className="mt-5 flex-row flex-wrap gap-1.5">
				{keys.map((key, i) => (
					<Key
						key={key}
						text={key}
						hasTVPreferredFocus={i === 0}
						onPress={() => onChange(value + key)}
						onFocus={onFocus}
					/>
				))}
				<Key
					wide
					icon={SpaceBar}
					aria-label={t("search.space")}
					onPress={() => {
						if (value && !value.endsWith(" ")) onChange(`${value} `);
					}}
					onFocus={onFocus}
				/>
				<Key
					wide
					icon={Backspace}
					aria-label={t("search.backspace")}
					onPress={() => onChange(value.slice(0, -1))}
					onFocus={onFocus}
				/>
				<Key
					wide
					text={t("search.clear")}
					onPress={() => onChange("")}
					onFocus={onFocus}
				/>
			</View>
		</FocusGroup>
	);
};
