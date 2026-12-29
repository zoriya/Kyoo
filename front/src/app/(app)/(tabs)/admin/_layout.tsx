import { Slot, usePathname } from "expo-router";
import { TopTabs } from "expo-router/js-top-tabs";
import {
	type NavigationProp,
	type ParamListBase,
	useFocusEffect,
	useNavigation,
} from "expo-router/react-navigation";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, View } from "react-native";
import { useResolveClassNames } from "uniwind";
import { H1, Link, P } from "~/primitives";
import { cn } from "~/utils";

export const unstable_settings = {
	anchor: "unmatched",
};

export default function AdminTabsLayout() {
	const { t } = useTranslation();
	const navigation = useNavigation<NavigationProp<ParamListBase>>();
	const { backgroundColor: navbar } = useResolveClassNames(
		"bg-card dark:bg-background",
	);
	const { color: activeColor } = useResolveClassNames(
		"text-slate-900 dark:text-slate-100",
	);
	const { color: inactiveColor } = useResolveClassNames(
		"text-slate-500 dark:text-slate-400",
	);
	const { color: borderColor } = useResolveClassNames(
		"border-slate-300 dark:border-slate-700",
	);

	useFocusEffect(
		useCallback(() => {
			for (let nav = navigation; nav; nav = nav.getParent()) {
				nav.setOptions({ headerShadowVisible: false });
			}

			return () => {
				for (let nav = navigation; nav; nav = nav.getParent()) {
					nav.setOptions({ headerShadowVisible: undefined });
				}
			};
		}, [navigation]),
	);

	if (Platform.OS === "web") return <AdminWebLayout />;

	return (
		<TopTabs
			screenOptions={{
				tabBarStyle: {
					backgroundColor: navbar as string,
					borderBottomColor: borderColor as string,
				},
				tabBarIndicatorStyle: {
					backgroundColor: activeColor as string,
				},
				tabBarActiveTintColor: activeColor as string,
				tabBarInactiveTintColor: inactiveColor as string,
			}}
		>
			<TopTabs.Screen
				name="unmatched"
				options={{
					tabBarLabel: t("admin.unmatched.label"),
				}}
			/>
			<TopTabs.Screen
				name="requests"
				options={{
					tabBarLabel: t("requests.label"),
				}}
			/>
			<TopTabs.Screen
				name="streams"
				options={{
					tabBarLabel: t("admin.streams.title"),
				}}
			/>
			<TopTabs.Screen
				name="users"
				options={{
					tabBarLabel: t("admin.users.label"),
				}}
			/>
			<TopTabs.Screen
				name="apikeys"
				options={{
					tabBarLabel: t("admin.apikeys.label"),
				}}
			/>
			<TopTabs.Screen
				name="webhooks"
				options={{
					tabBarLabel: t("admin.webhooks.label"),
				}}
			/>
		</TopTabs>
	);
}

const tabs = [
	"unmatched",
	"requests",
	"streams",
	"users",
	"apikeys",
	"webhooks",
] as const;

const AdminWebLayout = () => {
	const { t } = useTranslation();
	const current = usePathname().split("/")[2];

	return (
		<View className="w-full max-w-7xl flex-1 self-center">
			<View className="gap-6 px-2 pt-8 md:px-8">
				<H1 className="text-4xl font-bold">{t("navbar.admin")}</H1>
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					role="tablist"
					className="grow-0 border-b border-outline"
				>
					{tabs.map((x) => (
						<Link
							key={x}
							href={`/admin/${x}`}
							replace
							role="tab"
							aria-selected={current === x}
							className={cn(
								"group h-12 justify-center border-b-3 px-4 outline-0",
								"ring-highlight focus-visible:ring-3",
								current === x ? "border-accent-bright" : "border-transparent",
							)}
						>
							<P
								className={cn(
									"text-sm font-semibold transition-colors group-highlighted:text-slate-900 dark:group-highlighted:text-slate-50",
									current === x && "text-slate-900 dark:text-slate-50",
								)}
							>
								{t(
									x === "streams"
										? "admin.streams.title"
										: x === "requests"
											? "requests.label"
											: `admin.${x}.label`,
								)}
							</P>
						</Link>
					))}
				</ScrollView>
			</View>
			<Slot />
		</View>
	);
};
