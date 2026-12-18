import SwitchAccount from "@material-symbols/svg-400/rounded/switch_account.svg";
import Sync from "@material-symbols/svg-400/rounded/sync.svg";
import { Stack, useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import Animated from "react-native-reanimated";
import { useDLE } from "~/data";
import { Show } from "~/models";
import {
	Button,
	H1,
	IconButton,
	ImageBackground,
	Link,
	P,
	rem,
	Segmented,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { useAccounts } from "~/providers/account-context";
import { SvgWave } from "~/ui/details/wave";
import {
	HeaderBackground,
	NavbarProfile,
	NavbarTitle,
	useScrollNavbar,
} from "~/ui/navbar";
import { getDisplayDate } from "~/utils";
import KyooLongLogo from "~public/icon-long.svg";

export const FormPage = ({
	children,
	apiUrl,
}: {
	children: ReactNode;
	apiUrl?: string;
}) => {
	const { t } = useTranslation();
	const accounts = useAccounts();
	const [seed, setSeed] = useState(0);
	const { data: show } = useDLE(
		{
			schema: Show,
			path: ["api", "shows", "random"],
			// a new random show each time the button is pressed
			params: { seed },
			apiUrl,
			enabled: Platform.OS === "web" || !!apiUrl,
		},
		{ returnError: true },
	);
	const art = show?.backdrop ?? show?.thumbnail;

	const wide = useBreakpointValue({ xs: false, md: true });
	const { scrollHandler, headerProps } = useScrollNavbar({
		imageHeight: rem(80),
		Left: NavbarTitle,
		Right: NavbarProfile,
	});

	const artView = (
		<ImageBackground
			src={
				art && apiUrl ? { ...art, high: `${apiUrl}${art.high}` } : (art ?? null)
			}
			quality="high"
			alt=""
			className="h-80 md:h-auto md:flex-1"
		>
			<View className="absolute inset-0 bg-linear-to-t from-slate-950/80 to-transparent to-30%" />
			<View className="absolute inset-0 bg-linear-to-b from-slate-950/55 to-transparent to-18%" />
			<View className="absolute top-8 left-10 max-md:hidden">
				<KyooLongLogo
					color="#fff"
					style={{ height: 30, width: (531.15 / 149) * 30 }}
				/>
			</View>
			{show && (
				<View className="absolute bottom-10 left-10 flex-row items-center gap-3.5 max-md:hidden">
					<IconButton
						icon={Sync}
						onPress={() => setSeed((x) => x + 1)}
						className="h-10 w-10 items-center justify-center bg-slate-950/45 p-0 highlighted:bg-slate-50/20"
						iconClassName="h-5 w-5 fill-slate-50 dark:fill-slate-50"
						{...tooltip(t("login.shuffle"))}
					/>
					<View className="gap-0.5">
						<P className="text-xs font-semibold tracking-widest text-slate-400 uppercase dark:text-slate-400">
							{t("login.library")}
						</P>
						<P className="text-[15px] text-slate-200 dark:text-slate-200">
							<P className="font-semibold text-slate-50 dark:text-slate-50">
								{show.name}
							</P>
							{` · ${getDisplayDate(show)}`}
						</P>
					</View>
				</View>
			)}
			<View className="absolute inset-y-0 right-0 w-20 max-md:hidden">
				<SvgWave vertical className="fill-card" />
			</View>
		</ImageBackground>
	);

	return (
		<View className="flex-1 bg-dark md:flex-row">
			<Stack.Screen
				options={{
					animation: "none",
					headerShown: Platform.OS !== "web" && !Platform.isTV,
				}}
			/>
			{Platform.OS !== "web" && <HeaderBackground {...headerProps} />}
			{/* side by side, only the form scrolls & makes room for the keyboard */}
			{wide && artView}
			<KeyboardAvoidingView
				behavior="padding"
				className="max-md:flex-1 md:w-140 tv:w-170"
			>
				<Animated.ScrollView
					onScroll={scrollHandler}
					scrollEventThrottle={16}
					keyboardShouldPersistTaps="handled"
					snapToAlignment="item"
					contentContainerClassName="grow"
				>
					{!wide && artView}
					<View className="grow bg-card">
						<View
							className="absolute inset-x-0 bottom-full -mb-px h-10 md:hidden"
							style={{ transform: [{ scaleX: -1 }] }}
						>
							<SvgWave className="fill-card" />
						</View>
						<View className="grow justify-center px-6 py-10 md:px-14">
							<View className="w-full max-w-100 gap-5 self-center tv:max-w-140">
								{children}
							</View>
						</View>
						{accounts.length > 0 && (
							<View className="px-6 pb-8 md:px-14">
								<View className="w-full max-w-100 self-center tv:max-w-140">
									<Button
										icon={SwitchAccount}
										text={t("login.switch.open")}
										as={Link}
										href="/accounts"
										replace
										className="self-end bg-transparent px-4 highlighted:scale-105 highlighted:bg-slate-500/20 native:highlighted:bg-slate-500/20"
										textClassName="text-sm font-medium text-slate-600 dark:text-slate-300"
										iconClassName="fill-slate-600 dark:fill-slate-300"
									/>
								</View>
							</View>
						)}
					</View>
				</Animated.ScrollView>
			</KeyboardAvoidingView>
		</View>
	);
};

export const FormHeader = ({
	title,
	description,
	mode,
	apiUrl,
}: {
	title: string;
	description?: string;
	mode?: "login" | "register";
	// shows the server you're logging into
	apiUrl?: string;
}) => {
	const { t } = useTranslation();
	const router = useRouter();
	const host =
		Platform.OS === "web"
			? window.location.host
			: apiUrl?.replace(/^\w+:\/\//, "");

	return (
		<View scrollSnapAlign="center" className="gap-5">
			{host && (
				<Link
					href={Platform.OS !== "web" ? "/server" : null}
					className="h-8 flex-row items-center gap-2 self-start rounded-full bg-background pr-3.5 pl-3 ring-highlight outline-0 native:highlighted:ring-3 tv:highlighted:scale-105"
				>
					<View className="h-2 w-2 rounded-full bg-emerald-400" />
					<P className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">
						{host}
					</P>
					{Platform.OS !== "web" && (
						<P className="ml-1 text-[13px] text-accent dark:text-purple-300">
							{t("login.change-server")}
						</P>
					)}
				</Link>
			)}
			<View className="gap-2">
				<H1 className="text-4xl font-bold">{title}</H1>
				{description && <P className="leading-6">{description}</P>}
			</View>
			{mode && (
				<Segmented
					options={(["login", "register"] as const).map((x) => ({
						label: t(`login.${x}`),
						value: x,
					}))}
					value={mode}
					setValue={(x) =>
						router.replace(
							x === "login" && Platform.isTV ? "/login?form=true" : `/${x}`,
						)
					}
					stretch
					className="bg-background"
				/>
			)}
		</View>
	);
};

export const Field = ({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) => {
	return (
		<View scrollSnapAlign="center" className="gap-1.5">
			<P className="text-sm font-medium text-slate-900 dark:text-slate-100">
				{label}
			</P>
			{children}
		</View>
	);
};
