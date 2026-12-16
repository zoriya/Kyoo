import Admin from "@material-symbols/svg-400/rounded/admin_panel_settings.svg";
import Register from "@material-symbols/svg-400/rounded/app_registration.svg";
import Close from "@material-symbols/svg-400/rounded/close.svg";
import Key from "@material-symbols/svg-400/rounded/key.svg";
import Login from "@material-symbols/svg-400/rounded/login.svg";
import Logout from "@material-symbols/svg-400/rounded/logout.svg";
import Play from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import Search from "@material-symbols/svg-400/rounded/search-fill.svg";
import Settings from "@material-symbols/svg-400/rounded/settings.svg";
import { useNavigation, usePathname, useRouter } from "expo-router";
import { useIsFocused } from "expo-router/react-navigation";
import {
	type ComponentProps,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	type PressableProps,
	Text,
	type TextInputInstance,
	type TextInputProps,
	View,
	type ViewProps,
} from "react-native";
import Animated, {
	Extrapolation,
	interpolate,
	type SharedValue,
	useAnimatedReaction,
	useAnimatedScrollHandler,
	useAnimatedStyle,
	useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { ScopedTheme, useResolveClassNames, useUniwind } from "uniwind";
import {
	Avatar,
	HR,
	Icon,
	IconButton,
	Link,
	Menu,
	PressableFeedback,
	TextInput,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { useAccount, useAccounts } from "~/providers/account-context";
import { useLogout } from "~/ui/login/logic";
import { CastButton } from "~/ui/player/controls/misc";
import { cn, useGlobalQueryState } from "~/utils";
import KyooLongLogo from "~public/icon-long.svg";

export const NavbarLeft = () => {
	const { t } = useTranslation();
	const account = useAccount();

	if (Platform.OS !== "web") return <NavbarTitle />;

	return (
		<View className="flex-row items-center gap-1 sm:gap-4">
			<NavbarTitle />
			<View className="flex-row items-center sm:gap-1">
				<NavbarLink href="/browse" label={t("navbar.browse")} />
				{account && (
					<NavbarLink href="/profiles/me" label={t("navbar.profile")} />
				)}
				{account?.isAdmin && (
					<Menu Trigger={NavbarLink} match="/admin" label={t("navbar.admin")}>
						<Menu.Item
							label={t("admin.unmatched.label")}
							icon={Search}
							href="/admin/unmatched"
						/>
						<Menu.Item
							label={t("admin.streams.title")}
							icon={Play}
							href="/admin/streams"
						/>
						<Menu.Item
							label={t("admin.users.label")}
							icon={Admin}
							href="/admin/users"
						/>
						<Menu.Item
							label={t("admin.apikeys.label")}
							icon={Key}
							href="/admin/apikeys"
						/>
					</Menu>
				)}
			</View>
		</View>
	);
};

const NavbarLink = ({
	href,
	match,
	label,
	className,
	...props
}: {
	match?: string;
	label: string;
} & ComponentProps<typeof Link>) => {
	const current = usePathname().startsWith((match ?? href)!);
	return (
		<Link
			href={href}
			aria-current={current ? "page" : undefined}
			className={cn(
				"rounded-full px-2 py-2 ring-highlight outline-0 transition-colors focus-visible:ring-3 sm:px-3.5 highlighted:bg-slate-500/10",
				current &&
					"bg-accent/12 dark:bg-slate-500/15 highlighted:bg-accent/12 dark:highlighted:bg-slate-500/15",
				className,
			)}
			{...props}
		>
			<Text
				className={cn(
					"font-headers text-xs font-semibold tracking-[.08em] uppercase sm:text-[13px]",
					current
						? "text-accent-dark dark:text-slate-50"
						: "text-slate-600 dark:text-slate-300",
				)}
			>
				{label}
			</Text>
		</Link>
	);
};

export const NavbarTitle = ({
	className,
	...props
}: Partial<ComponentProps<typeof Link>>) => {
	const { t } = useTranslation();
	const { color } = useResolveClassNames("text-slate-900 dark:text-slate-50");

	return (
		<Link
			href="/"
			aria-label={t("navbar.home")}
			className={cn("m-2 outline-0", className)}
			{...tooltip(t("navbar.home"))}
			{...props}
		>
			<View className="overflow-hidden max-sm:web:w-6">
				<KyooLongLogo
					color={color as string}
					style={{ height: 24, width: (531.15 / 149) * 24 }}
				/>
			</View>
		</Link>
	);
};

export const NavbarRight = () => {
	const router = useRouter();
	const path = usePathname();
	const [q, setQuery] = useGlobalQueryState<string | undefined>("q", undefined);

	return (
		<View className="shrink flex-row items-center gap-2">
			<SearchBar
				key={path}
				value={path === "/browse" ? q : undefined}
				onChangeText={(query) => {
					if (path === "/browse") {
						setQuery(query || undefined);
					}
				}}
				onSubmitEditing={(e) => {
					const query = e.nativeEvent.text;
					if (query && path !== "/browse") {
						router.push(`/browse?q=${query}`);
					}
				}}
			/>
			{Platform.OS !== "web" && (
				<CastButton iconClassName="fill-slate-700 dark:fill-slate-200" />
			)}
			<NavbarProfile />
		</View>
	);
};

// a field on wide screens, an icon opening it over the whole bar on narrow ones
const SearchBar = ({ value, onChangeText, ...props }: TextInputProps) => {
	const { t } = useTranslation();
	const [open, setOpen] = useState(!!value);
	const inputRef = useRef<TextInputInstance>(null);
	const wide = useBreakpointValue({ xs: false, md: Platform.OS === "web" });

	useEffect(() => {
		if (Platform.OS !== "web") return;
		const onKey = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement;
			if (e.key !== "/" || target.isContentEditable) return;
			if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
			e.preventDefault();
			setOpen(true);
			inputRef.current?.focus();
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, []);

	if (!wide && !open) {
		return (
			<IconButton
				icon={Search}
				onPress={() => setOpen(true)}
				className="h-10 w-10 items-center justify-center border border-slate-900/5 bg-white/70 dark:border-slate-50/15 dark:bg-slate-950/40 web:backdrop-blur-md"
				iconClassName="h-5 w-5 fill-slate-700 dark:fill-slate-200"
				{...tooltip(t("navbar.search"))}
			/>
		);
	}

	return (
		<View
			className={cn(
				"flex-row items-center",
				!wide &&
					"flex-1 web:fixed web:inset-x-0 web:top-0 web:z-50 web:h-16 web:bg-card web:px-4 web:dark:bg-background",
			)}
		>
			<View
				className={cn(
					"h-10 flex-1 flex-row items-center gap-2.5 rounded-full border border-slate-900/5 bg-white/70 pr-2 pl-3.5 dark:border-slate-50/15 dark:bg-slate-950/40 web:backdrop-blur-md",
					"ring-slate-500/40 focus-within:ring-2",
					wide && "w-80",
				)}
			>
				<Icon
					icon={Search}
					className="h-5 w-5 fill-slate-400 dark:fill-slate-400"
				/>
				<TextInput
					ref={inputRef}
					value={value}
					onChangeText={onChangeText}
					autoFocus={!wide}
					placeholder={t("navbar.search-placeholder")}
					textAlignVertical="center"
					className="h-full min-w-0 flex-1 font-sans text-sm text-slate-900 outline-0 dark:text-slate-50"
					// @ts-expect-error not yet in typescript i think
					includeFontPadding={false}
					placeholderTextColorClassName="accent-slate-400"
					{...props}
				/>
				{value || !wide ? (
					<IconButton
						icon={Close}
						onPress={() => {
							inputRef.current?.clear();
							onChangeText?.("");
							if (!wide) setOpen(false);
						}}
						className="p-1"
						iconClassName="h-4 w-4 fill-slate-600 dark:fill-slate-300"
						{...tooltip(t("search.clear"))}
					/>
				) : (
					wide && (
						<Text className="h-5.5 min-w-5.5 rounded-md border border-slate-500/40 text-center font-sans text-xs leading-5 font-semibold text-slate-600 dark:text-slate-300">
							/
						</Text>
					)
				)}
			</View>
		</View>
	);
};

export const getDisplayUrl = (url: string) => {
	url = url.replace(/\/api$/, "");
	url = url.replace(/https?:\/\//, "");
	return url;
};

export const NavbarProfile = () => {
	const { t } = useTranslation();
	const account = useAccount();
	const accounts = useAccounts();
	const guest = accounts.some((x) => x.selected && x.guest);
	const logout = useLogout();
	const router = useRouter();
	const pathname = usePathname();

	return (
		<Menu
			Trigger={Avatar<PressableProps>}
			as={PressableFeedback}
			account={account}
			placeholder={account?.username}
			alt={t("navbar.login")}
			className={cn(
				"my-2 mr-1 h-9 w-9 justify-center ring-2 ring-slate-500/25 sm:mr-2",
				Platform.isTV && "ring-slate-200 highlighted:ring-3",
			)}
			placeholderClassName="font-semibold"
			{...tooltip(account?.username ?? t("navbar.login"))}
		>
			{accounts?.map((x) => (
				<Menu.Item
					key={x.id}
					label={
						Platform.OS === "web"
							? x.username
							: `${x.username} - ${getDisplayUrl(x.apiUrl)}`
					}
					left={<Avatar placeholder={x.username} account={x} />}
					selected={x.selected}
					onSelect={() => {
						x.select();
						if (["/login", "/register", "/server"].includes(pathname))
							router.replace("/");
					}}
				/>
			))}
			{accounts.length > 0 && <HR />}
			<Menu.Item label={t("misc.settings")} icon={Settings} href="/settings" />
			{!account && !guest ? (
				<>
					<Menu.Item
						label={t("login.login")}
						icon={Login}
						href={Platform.OS === "web" ? "/login" : "/server"}
					/>
					<Menu.Item
						label={t("login.register")}
						icon={Register}
						href={Platform.OS === "web" ? "/register" : "/server"}
					/>
				</>
			) : (
				<>
					<Menu.Item
						label={t("login.add-account")}
						icon={Login}
						href={Platform.OS === "web" ? "/login" : "/server"}
					/>
					<Menu.Item
						label={t("login.logout")}
						icon={Logout}
						onSelect={() => logout()}
					/>
				</>
			)}
		</Menu>
	);
};

export const useScrollNavbar = ({
	imageHeight,
	tab = false,
}: {
	imageHeight: number | SharedValue<number>;
	tab?: boolean;
}) => {
	const insets = useSafeAreaInsets();
	const height = Platform.isTV
		? 0
		: insets.top + (Platform.OS === "ios" ? 44 : 56);

	const scrollY = useSharedValue(0);
	const scrollHandler = useAnimatedScrollHandler((event) => {
		scrollY.value = event.contentOffset.y;
	});
	const opacity = useAnimatedStyle(() => {
		const ih =
			typeof imageHeight === "number" ? imageHeight : imageHeight.value;
		return {
			// stays see-through, then turns opaque quickly while the text
			// switches to the theme's colors (see overArt)
			opacity: interpolate(
				scrollY.value,
				[0, (ih - height) * 0.6, (ih - height) * 0.66],
				[0, 0.3, 1],
				Extrapolation.CLAMP,
			),
		};
	}, [imageHeight, height]);
	const reverse = useAnimatedStyle(() => {
		const ih =
			typeof imageHeight === "number" ? imageHeight : imageHeight.value;
		return {
			opacity: interpolate(
				scrollY.value,
				[0, (ih - height) * 0.66],
				[1, 0],
				Extrapolation.CLAMP,
			),
		};
	}, [imageHeight, height]);

	// the navbar stays dark over the art, and follows the theme once opaque
	const [overArt, setOverArt] = useState(true);
	useAnimatedReaction(
		() => {
			const ih =
				typeof imageHeight === "number" ? imageHeight : imageHeight.value;
			return scrollY.value < (ih - height) * 0.63;
		},
		(cur, prev) => {
			if (cur !== prev) scheduleOnRN(setOverArt, cur);
		},
		[imageHeight, height],
	);
	const { theme } = useUniwind();
	const navTheme = overArt ? "dark" : theme;

	const nav = useNavigation();
	const focused = useIsFocused();
	const { backgroundColor: navbar } = useResolveClassNames(
		"bg-card dark:bg-background",
	);
	const { color } = useResolveClassNames("text-slate-900 dark:text-slate-200");
	useLayoutEffect(() => {
		const n = tab ? nav.getParent() : nav;
		if (focused) {
			n?.setOptions({
				headerTransparent: true,
				headerStyle: { backgroundColor: "transparent" },
				headerTitle: () => (
					<ScopedTheme theme={navTheme}>
						<NavbarLeft />
					</ScopedTheme>
				),
				headerRight: () => (
					<ScopedTheme theme={navTheme}>
						<NavbarRight />
					</ScopedTheme>
				),
				headerTintColor: navTheme === "dark" ? "#e2e8f0" : (color as string),
			});
		}
		return () =>
			n?.setOptions({
				headerTransparent: false,
				headerStyle: { backgroundColor: navbar as string },
				headerTitle: () => (
					<ScopedTheme theme={theme}>
						<NavbarLeft />
					</ScopedTheme>
				),
				headerRight: () => (
					<ScopedTheme theme={theme}>
						<NavbarRight />
					</ScopedTheme>
				),
				headerTintColor: color as string,
			});
	}, [nav, tab, focused, navbar, navTheme, theme, color]);

	return {
		scrollHandler,
		headerProps: {
			opacity,
			reverse,
			height,
			focused,
		},
		headerHeight: height,
	};
};

export const HeaderBackground = ({
	children,
	opacity,
	reverse,
	height,
	focused,
	className,
	style,
	...props
}: ViewProps & ReturnType<typeof useScrollNavbar>["headerProps"]) => {
	// this is to handle transparent modals, to prevent duplicated header bar.
	if (Platform.isTV || !focused) return null;
	return (
		<>
			<Animated.View
				className={cn(
					"absolute z-10 w-full bg-card shadow-lg shadow-black/10 dark:bg-background dark:shadow-black/40",
					className,
				)}
				style={[{ height }, opacity, style]}
				{...props}
			/>
			<Animated.View
				className={cn(
					"absolute z-10 w-full bg-linear-to-b from-slate-950/70 to-transparent",
					className,
				)}
				style={[{ height }, reverse, style]}
				{...props}
			/>
			{children}
		</>
	);
};
