import { Stack } from "expo-router";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResolveClassNames } from "uniwind";
import { MiniPlayer, TabBarHeightProvider } from "~/ui/mini-player";
import { NavbarLeft, NavbarRight } from "~/ui/navbar";
import { OfflineBanner } from "~/ui/offline-banner";
import { ProgressSync } from "~/ui/player/progress-observer";

export { ErrorBoundary } from "~/ui/error-boundary";

export const unstable_settings = {
	anchor: "(tabs)",
};

export default function Layout() {
	const insets = useSafeAreaInsets();
	const { backgroundColor: navbar } = useResolveClassNames(
		"bg-card dark:bg-background",
	);
	const { color } = useResolveClassNames("text-slate-900 dark:text-slate-200");

	return (
		<TabBarHeightProvider>
			<Stack
				screenOptions={{
					headerShown: !Platform.isTV,
					...(!Platform.isTV && {
						headerTitle: () => <NavbarLeft />,
						headerRight: () => <NavbarRight />,
					}),
					...(Platform.OS === "web" && { headerLeft: () => null }),
					contentStyle: {
						paddingLeft: insets.left,
						paddingRight: insets.right,
					},
					headerStyle: {
						backgroundColor: navbar as string,
					},
					headerTintColor: color as string,
				}}
			/>
			<MiniPlayer />
			<OfflineBanner />
			<ProgressSync />
		</TabBarHeightProvider>
	);
}
