import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import ExpandLess from "@material-symbols/svg-400/rounded/keyboard_arrow_up-fill.svg";
import { useRouter } from "expo-router";
import {
	type ComponentProps,
	type ComponentType,
	createContext,
	type ReactElement,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react";
import {
	KeyboardAvoidingView,
	Platform,
	Pressable,
	useWindowDimensions,
	View,
} from "react-native";
import {
	GestureDetector,
	ScrollView as GHScrollView,
	type PanGesture,
	usePanGesture,
} from "react-native-gesture-handler";
import Animated, {
	Easing,
	type SharedValue,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SvgProps } from "react-native-svg";
import { Portal } from "react-native-teleport";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames } from "uniwind";
import { cn } from "~/utils";
import { HRP } from "./divider";
import { FocusTrap } from "./focus";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { Heading, P } from "./text";

const MenuContext = createContext<
	| {
			close: () => void;
			openSub: (
				children?: ReactNode | ReactNode[] | null | (() => ReactNode),
			) => void;
			hidden: {
				revealed: boolean;
				toggle: () => void;
				setHeight: (height: number) => void;
			} | null;
			pan: PanGesture;
			scrollY: SharedValue<number>;
	  }
	| undefined
>(undefined);

type Optional<T, K extends keyof any> = Omit<T, K> & Partial<T>;

const Menu = <AsProps,>({
	Trigger,
	onMenuOpen,
	onMenuClose,
	children,
	isOpen: outerOpen,
	setOpen: outerSetOpen,
	title,
	scroll,
	...props
}: {
	Trigger: ComponentType<AsProps>;
	children?: ReactNode | ReactNode[] | null | (() => ReactNode);
	title?: string;
	// `false` when the children bring their own list to fill the sheet
	scroll?: boolean;
	onMenuOpen?: () => void;
	onMenuClose?: () => void;
	isOpen?: boolean;
	setOpen?: (v: boolean) => void;
} & Optional<AsProps, "onPress">) => {
	const alreadyRendered = useRef(false);
	const [innerOpen, innerSetOpen] = useState(false);
	const controlled = outerOpen !== undefined && outerSetOpen !== undefined;
	const isOpen = controlled ? outerOpen : innerOpen;
	const setOpen = controlled ? outerSetOpen : innerSetOpen;

	const onOpen = useEffectEvent(() => {
		onMenuOpen?.();
	});
	const onClose = useEffectEvent(() => {
		onMenuClose?.();
	});
	useEffect(() => {
		if (isOpen) onOpen();
		else if (alreadyRendered.current) onClose?.();
		alreadyRendered.current = true;
	}, [isOpen]);

	// stays mounted while the sheet animates out
	const [mounted, setMounted] = useState(isOpen);
	if (isOpen && !mounted) setMounted(true);
	const unmount = useCallback(() => setMounted(false), []);

	return (
		<>
			<Trigger
				onPress={() => {
					setOpen(true);
				}}
				{...(props as AsProps)}
			/>
			{mounted && (
				<Portal hostName="root">
					<MenuSheet
						open={isOpen}
						close={() => setOpen(false)}
						onHidden={unmount}
						title={title}
						scroll={scroll}
					>
						{children}
					</MenuSheet>
				</Portal>
			)}
		</>
	);
};

const MenuSheet = ({
	open,
	close,
	onHidden,
	title,
	nested,
	scroll = true,
	children,
}: {
	open: boolean;
	close: () => void;
	onHidden?: () => void;
	title?: string;
	nested?: boolean;
	scroll?: boolean;
	children?: ReactNode | ReactNode[] | null | (() => ReactNode);
}) => {
	const [sub, setSub] = useState<{
		children?: ReactNode | ReactNode[] | null | (() => ReactNode);
	} | null>(null);

	// above xl the menu is a full height side panel that slides from the right,
	const isPanel = useResolveClassNames("xl:top-0").top !== undefined;
	const [shown, setShown] = useState(false);
	useEffect(() => {
		setShown(true);
	}, []);

	const visible = open && shown;
	const { height } = useWindowDimensions();

	const [hiddenHeight, setHiddenHeight] = useState(0);
	const [revealed, setRevealed] = useState(false);
	const canHide = scroll && !isPanel && !Platform.isTV;
	const collapsed = canHide ? hiddenHeight : 0;
	const rest = revealed ? 0 : collapsed;
	// unmount once the closing transition is over
	useEffect(() => {
		if (open) return;
		const timeout = setTimeout(() => onHidden?.(), 200);
		return () => clearTimeout(timeout);
	}, [open, onHidden]);

	const drag = useSharedValue(0);
	const scrollY = useSharedValue(0);
	// translation at which the sheet started to follow the finger
	const base = useSharedValue<number | null>(null);
	const pan = usePanGesture({
		enabled: !isPanel && !Platform.isTV,
		activeOffsetY: [-10, 10],
		onActivate: () => {
			"worklet";
			base.value = null;
		},
		onUpdate: (e) => {
			"worklet";
			if (base.value === null) {
				const down = e.translationY > 0 && scrollY.value <= 0;
				const up = e.translationY < 0 && rest > 0;
				if (!down && !up) return;
				base.set(e.translationY);
			}
			drag.value = Math.max(-rest, e.translationY - base.value);
		},
		onDeactivate: (e) => {
			"worklet";
			if (base.value === null) return;
			const y = rest + drag.value + e.velocityY * 0.1;
			if (y > collapsed + 80) {
				scheduleOnRN(close);
				return;
			}
			// the css transition of the rest position runs along, with the same curve
			scheduleOnRN(setRevealed, y < collapsed / 2);
			drag.value = withTiming(0, {
				duration: 200,
				easing: Easing.bezier(0, 0, 0.58, 1),
			});
		},
	});

	return (
		<MenuContext.Provider
			value={{
				close,
				openSub: (children) => setSub({ children }),
				hidden: canHide
					? {
							revealed,
							toggle: () => setRevealed(!revealed),
							setHeight: setHiddenHeight,
						}
					: null,
				pan,
				scrollY,
			}}
		>
			<Animated.View
				className="absolute inset-0"
				style={{
					opacity: visible ? 1 : 0,
					transitionProperty: "opacity",
					transitionDuration: "200ms",
				}}
			>
				<Pressable
					onPress={close}
					tabIndex={-1}
					className={cn("flex-1 bg-transparent", !nested && "bg-black/50")}
				/>
			</Animated.View>
			<GestureDetector gesture={pan}>
				<Animated.View
					pointerEvents="box-none"
					className="absolute inset-0"
					style={{ transform: [{ translateY: drag }] }}
				>
					<Animated.View
						className={cn(
							"absolute bottom-0 w-full self-center bg-white px-safe pb-safe sm:mx-safe-or-12 sm:max-w-2xl sm:px-0 dark:bg-background",
							"mt-20 rounded-t-4xl pt-3 tv:pt-8",
							scroll ? !collapsed && "max-h-[80vh]" : "h-[80vh] xl:h-auto",
							"xl:top-0 xl:right-0 xl:mt-0 xl:mr-0 xl:max-h-screen xl:max-w-xl xl:rounded-l-4xl xl:rounded-tr-none xl:pt-safe-offset-10 xl:pr-safe",
						)}
						style={{
							// the hidden part is below the screen, it doesn't count in the 80vh
							maxHeight: collapsed ? height * 0.8 + collapsed : undefined,
							transform: [
								isPanel
									? { translateX: visible ? "0%" : "100%" }
									: { translateY: visible && !sub ? "0%" : "100%" },
								{ translateY: rest },
							],
							transitionProperty: "transform",
							transitionDuration: "200ms",
							transitionTimingFunction: "ease-out",
						}}
					>
						<View className="mb-5 h-1 w-10 self-center rounded-full bg-slate-400/60 tv:hidden xl:hidden" />
						<KeyboardAvoidingView
							behavior="padding"
							className={scroll ? "shrink" : "flex-1"}
						>
							<FocusTrap
								onBack={close}
								className={scroll ? "shrink" : "flex-1"}
							>
								{title && <MenuTitle text={title} />}
								{scroll ? (
									<MenuScrollView snapToAlignment="item">
										{typeof children === "function" ? children() : children}
									</MenuScrollView>
								) : typeof children === "function" ? (
									children()
								) : (
									children
								)}
							</FocusTrap>
						</KeyboardAvoidingView>
					</Animated.View>
				</Animated.View>
			</GestureDetector>
			{sub && (
				<MenuSheet open={open} close={close} nested>
					{sub.children}
				</MenuSheet>
			)}
		</MenuContext.Provider>
	);
};

export const MenuTitle = ({ text }: { text: string }) => (
	<P className="mx-4 mb-3 font-headers text-2xl font-semibold text-slate-900 dark:text-slate-100 tv:mx-8">
		{text}
	</P>
);

const MenuHeader = ({
	title,
	image,
	children,
}: {
	title: string;
	image?: ReactNode;
	children?: ReactNode;
}) => (
	<View className="mx-4 mb-3 flex-row items-center gap-4 tv:mx-8">
		{image}
		<View className="flex-1">
			<Heading
				numberOfLines={2}
				className="text-xl font-semibold text-slate-900 dark:text-slate-100"
			>
				{title}
			</Heading>
			{children}
		</View>
	</View>
);
Menu.Header = MenuHeader;

const MenuItem = ({
	label,
	selected,
	left,
	onSelect,
	href,
	icon,
	disabled,
	closeOnSelect = true,
	...props
}: {
	label: string;
	selected?: boolean;
	left?: ReactElement;
	disabled?: boolean;
	closeOnSelect?: boolean;
	icon?: ComponentType<SvgProps>;
} & (
	| { onSelect: () => void; href?: undefined; download?: undefined }
	| { href: string; download?: boolean; onSelect?: undefined }
)) => {
	const menu = useContext(MenuContext);
	const router = useRouter();

	const icn = (icon || selected) && (
		<Icon
			icon={icon ?? Check}
			className={cn(
				"group-highlighted:fill-slate-200",
				disabled && "fill-slate-600 dark:fill-slate-600",
			)}
		/>
	);

	return (
		<PressableFeedback
			onPress={() => {
				if (closeOnSelect) menu?.close();
				onSelect?.call(null);
				if (href) router.push(href);
			}}
			disabled={disabled}
			hasTVPreferredFocus={selected}
			scrollSnapAlign="center"
			// same highlight as the web menu, where radix sets the attribute itself
			className={cn(
				"group h-15 w-full flex-row items-center gap-4 px-4 highlighted:bg-accent",
				"tv:mx-4 tv:h-12 tv:w-auto tv:overflow-hidden tv:rounded-full",
			)}
			{...props}
		>
			{left && left}
			{!left && icn}
			<P
				className={cn(
					"flex-1 group-highlighted:text-slate-200",
					// keep labels aligned with the ones that have an icon (size-6 + gap-4)
					!(icon || selected || left) && "pl-10",
					disabled && "text-slate-600",
				)}
			>
				{label}
			</P>
			{left && icn}
		</PressableFeedback>
	);
};
Menu.Item = MenuItem;

const Hidden = ({
	label,
	children,
}: {
	label: string;
	children?: ReactNode;
}) => {
	const hidden = useContext(MenuContext)?.hidden;
	const insets = useSafeAreaInsets();

	if (!hidden) {
		return (
			<>
				<HRP text={label} />
				{children}
			</>
		);
	}
	return (
		<>
			<PressableFeedback
				onPress={hidden.toggle}
				className="group mx-4 mt-2 h-12 flex-row items-center gap-2 border-t border-slate-400/25"
			>
				<P className="flex-1 font-headers text-sm font-semibold tracking-widest uppercase">
					{label}
				</P>
				<Icon icon={hidden.revealed ? ExpandMore : ExpandLess} />
			</PressableFeedback>
			<View
				onLayout={(e) => hidden.setHeight(e.nativeEvent.layout.height)}
				// keeps the items out of the bottom inset when collapsed
				style={{ paddingTop: insets.bottom }}
			>
				{children}
			</View>
		</>
	);
};
Menu.Hidden = Hidden;

const MenuScrollView = ({
	onScroll,
	scrollEventThrottle = 16,
	...props
}: ComponentProps<typeof GHScrollView>) => {
	const menu = useContext(MenuContext);
	return (
		<GHScrollView
			simultaneousWith={menu?.pan}
			scrollEventThrottle={scrollEventThrottle}
			onScroll={(e) => {
				menu?.scrollY.set(e.nativeEvent.contentOffset.y);
				onScroll?.(e);
			}}
			{...props}
		/>
	);
};
Menu.ScrollView = MenuScrollView;

const Sub = ({
	children,
	...props
}: {
	label: string;
	selected?: boolean;
	left?: ReactElement;
	disabled?: boolean;
	icon?: ComponentType<SvgProps>;
	children?: ReactNode | ReactNode[] | null | (() => ReactNode);
}) => {
	const menu = useContext(MenuContext);
	return (
		<MenuItem
			closeOnSelect={false}
			onSelect={() => menu?.openSub(children)}
			{...props}
		/>
	);
};
Menu.Sub = Sub;

export { Menu };
