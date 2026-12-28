import { type ConfigPlugin, withAndroidManifest } from "expo/config-plugins";

// expo-speech-recognition asks for RECORD_AUDIO, which implies a required
// microphone. Most TVs don't have one, so the play store refuses the app.
export const withOptionalMic: ConfigPlugin = (config) =>
	withAndroidManifest(config, (config) => {
		const manifest = config.modResults.manifest;
		const features = manifest["uses-feature"] ?? [];
		manifest["uses-feature"] = [
			...features.filter(
				(x) => x.$["android:name"] !== "android.hardware.microphone",
			),
			{
				$: {
					"android:name": "android.hardware.microphone",
					"android:required": "false",
				},
			},
		];
		return config;
	});

export default withOptionalMic;
