import "tsx/cjs";
import type { ExpoConfig } from "expo/config";
import { supportedLanguages } from "./src/providers/translations.compile.ts";

const IS_DEV = process.env.APP_VARIANT === "development";
const IS_TV = process.env.EXPO_TV === "1";

export const expo: ExpoConfig = {
	name: IS_DEV ? "Kyoo Dev" : "Kyoo",
	slug: "kyoo",
	scheme: "kyoo",
	version: process.env.APP_VERSION || "1.0.0",
	platforms: ["web", "ios", "android"],
	orientation: "default",
	icon: "./public/favicon-96x96-dark.png",
	userInterfaceStyle: "automatic",
	ios: {
		supportsTablet: true,
	},
	android: {
		package: IS_DEV ? "dev.zoriya.kyoo.dev" : "dev.zoriya.kyoo",
		versionCode: process.env.ANDROID_VERSION_CODE
			? Number(process.env.ANDROID_VERSION_CODE)
			: undefined,
		adaptiveIcon: {
			foregroundImage: "./public/android-adaptive-icon.png",
			backgroundColor: "#6b00b8",
		},
		// progress of downloads
		permissions: ["android.permission.POST_NOTIFICATIONS"],
	},
	web: {
		bundler: "metro",
		favicon: "./public/icon.svg",
		output: "single",
	},
	extra: {
		eas: {
			projectId: "55de6b52-c649-4a15-9a45-569ff5ed036c",
		},
	},
	plugins: [
		"expo-router",
		"expo-image",
		"expo-status-bar",
		...(IS_TV
			? [
					[
						"@react-native-tvos/config-tv",
						{
							isTV: true,
							androidTVRequired: true,
							androidTVBanner: "./public/tv-banner.png",
						},
					] as [string, Record<string, unknown>],
					"./plugins/with-tv-splash",
					"./plugins/with-tv-key-repeat",
				]
			: []),
		["./plugins/with-tv-dev-menu"],
		[
			"expo-build-properties",
			{
				android: {
					usesCleartextTraffic: true,
					enableMinifyInReleaseBuilds: true,
					enableShrinkResourcesInReleaseBuilds: true,
				},
			},
		],
		"expo-localization",
		[
			"expo-splash-screen",
			{
				image: "./public/splash-screen.png",
				resizeMode: "contain",
				backgroundColor: "#6b00b8",
			},
		],
		["react-native-omni", { castReceiver: IS_TV }],
		[
			"expo-speech-recognition",
			{
				androidSpeechServicePackages: [
					"com.google.android.googlequicksearchbox",
					"com.google.android.tts",
				],
			},
		],
		"./plugins/with-optional-mic",
		"./plugins/withNotificationIcon",
		[
			"react-native-localization-settings",
			{
				languages: supportedLanguages,
			},
		],
		[
			"expo-font",
			{
				android: {
					fonts: [
						{
							fontFamily: "Poppins",
							fontDefinitions: [
								{
									path: "./node_modules/@expo-google-fonts/poppins/300Light/Poppins_300Light.ttf",
									weight: 300,
								},
								{
									path: "./node_modules/@expo-google-fonts/poppins/500Medium/Poppins_500Medium.ttf",
									weight: 500,
								},
							],
						},
						{
							fontFamily: "Sora",
							fontDefinitions: [
								{
									path: "./node_modules/@expo-google-fonts/sora/800ExtraBold/Sora_800ExtraBold.ttf",
									weight: 800,
								},
							],
						},
					],
				},
			},
		],
		[
			"expo-image-picker",
			{
				cameraPermission: false,
			},
		],
	],
	experiments: {
		typedRoutes: true,
		reactCompiler: true,
	},
};
