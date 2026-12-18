import Sync from "@material-symbols/svg-400/rounded/sync.svg";
import { Stack, useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import Animated from "react-native-reanimated";
import { useDLE } from "~/data";
import { Show } from "~/models";
import {
	A,
	H1,
	IconButton,
	ImageBackground,
	P,
	rem,
	Segmented,
	tooltip,
} from "~/primitives";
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

	const { scrollHandler, headerProps } = useScrollNavbar({
		imageHeight: rem(80),
		Left: NavbarTitle,
		Right: NavbarProfile,
	});

	return (
		<KeyboardAvoidingView behavior="padding" className="flex-1 bg-dark">
			<Stack.Screen
				options={{
					animation: "none",
					headerShown: Platform.OS !== "web" && !Platform.isTV,
				}}
			/>
			{Platform.OS !== "web" && <HeaderBackground {...headerProps} />}
			<Animated.ScrollView
				onScroll={scrollHandler}
				scrollEventThrottle={16}
				keyboardShouldPersistTaps="handled"
				contentContainerClassName="grow md:flex-row"
			>
				<ImageBackground
					src={
						art && apiUrl
							? { ...art, high: `${apiUrl}${art.high}` }
							: (art ?? null)
					}
					quality="high"
					alt=""
					className="h-80 md:-mr-20 md:h-auto md:flex-1"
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
				</ImageBackground>
				<View className="bg-card max-md:flex-1 md:w-140 tv:w-170">
					<View
						className="absolute inset-x-0 bottom-full -mb-px h-10 md:hidden"
						style={{ transform: [{ scaleX: -1 }] }}
					>
						<SvgWave className="fill-card" />
					</View>
					<View className="absolute inset-y-0 right-full -mr-px w-20 max-md:hidden">
						<SvgWave vertical className="fill-card" />
					</View>
					<View className="grow justify-center px-6 py-10 md:px-14">
						<View className="w-full max-w-100 gap-5 self-center tv:max-w-140">
							{children}
						</View>
					</View>
				</View>
			</Animated.ScrollView>
		</KeyboardAvoidingView>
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
		<>
			{host && (
				<View className="h-8 flex-row items-center gap-2 self-start rounded-full bg-background pr-3.5 pl-3">
					<View className="h-2 w-2 rounded-full bg-emerald-400" />
					<P className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">
						{host}
					</P>
					{Platform.OS !== "web" && (
						<A href="/server" className="ml-1 text-[13px] dark:text-purple-300">
							{t("login.change-server")}
						</A>
					)}
				</View>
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
					setValue={(x) => router.replace(`/${x}`)}
					stretch
					className="bg-background"
				/>
			)}
		</>
	);
};

export const Field = ({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) => (
	<View className="gap-1.5">
		<P className="text-sm font-medium text-slate-900 dark:text-slate-100">
			{label}
		</P>
		{children}
	</View>
);
