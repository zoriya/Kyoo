import {
	type ComponentProps,
	Suspense,
	useCallback,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Platform, View, type ViewProps } from "react-native";
import { usePlayerState } from "react-native-omni";
import Animated, {
	useAnimatedStyle,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Chapter, Entry, KImage, Serie } from "~/models";
import {
	FocusGroup,
	Image,
	isTouchDevice,
	P,
	useTVEventHandler,
} from "~/primitives";
import { cn } from "~/utils";
import { Back, Clock } from "./back";
import { BottomControls } from "./bottom-controls";
import { MiddleControls } from "./middle-controls";
import { PlayPauseOsd } from "./osd";
import { ProgressText } from "./progress";
import { SkipChapterButton } from "./skip-chapter";
import { TouchControls } from "./touch";

const isPhone = Platform.OS !== "web" && !Platform.isTV;

export const Controls = ({
	showHref,
	meta,
	next,
	chapters,
	hasPrev,
	hasNext,
	seekEnd,
	serie,
	entry,
	onPlay,
	forceShow,
}: {
	showHref?: string;
	meta: {
		name?: string;
		logo?: KImage | null;
		entryNumber?: string;
		entryName?: string;
		description?: string | null;
	};
	next?: ComponentProps<typeof SkipChapterButton>["next"];
	chapters: Chapter[];
	hasPrev: boolean;
	hasNext: boolean;
	seekEnd: () => void;
	serie?: Serie;
	entry?: Entry;
	onPlay: (videoSlug: string) => void;
	forceShow?: boolean;
}) => {
	const [hover, setHover] = useState(false);
	const [menuOpened, setMenuOpened] = useState(false);
	const [seeking, setSeeking] = useState(false);
	const [controlsVisible, setControlsVisible] = useState(false);
	const [idle, setIdle] = useState(false);
	const [bottomHeight, setBottomHeight] = useState(0);
	const [hiddenSeek, setHiddenSeek] = useState<{
		direction: number;
		held: boolean;
	} | null>(null);
	const skipChapter = useRef<(() => void) | null>(null);
	const [entriesOpen, setEntriesOpen] = useState(false);

	useTVEventHandler((event) => {
		if (event.eventType !== "down" || event.eventKeyAction === 0) return;
		if (!controlsVisible && !idle && serie) setEntriesOpen(true);
	});
	const insets = useSafeAreaInsets();
	// above the controls when they're shown, in the corner otherwise. phones keep
	// it above: the controls come and go on every tap. only the move is animated,
	// a layout transition would also slide the button in each time it mounts
	const skipBottom =
		bottomHeight && (controlsVisible || isPhone)
			? bottomHeight + 16
			: insets.bottom + 32;
	const skipStyle = useAnimatedStyle(() => ({
		bottom: withTiming(skipBottom, { duration: 300 }),
	}));

	const hoverControls = {
		onPointerEnter: (e) => {
			if (e.nativeEvent.pointerType === "mouse") setHover(true);
		},
		onPointerLeave: (e) => {
			if (e.nativeEvent.pointerType === "mouse") setHover(false);
		},
	} satisfies ViewProps;

	const setMenu = useCallback((val: boolean) => {
		setMenuOpened(val);
		// Disable hover since the menu overlay makes the pointer leave unreliable.
		if (!val) setHover(false);
	}, []);

	const onVisibilityChange = useCallback((visible: boolean, idle: boolean) => {
		setControlsVisible(visible);
		setIdle(idle);
		if (!visible) setHiddenSeek(null);
	}, []);

	return (
		<FocusGroup autoFocus className="absolute inset-0">
			<TouchControls
				forceShow={hover || menuOpened || seeking || entriesOpen || forceShow}
				onVisibilityChange={onVisibilityChange}
				onHiddenSeek={setHiddenSeek}
				onHiddenSelect={() => {
					if (!skipChapter.current) return false;
					skipChapter.current();
					return true;
				}}
				className="absolute inset-0"
			>
				{/* black only: a tinted or opaque band would lift the blacks of a dark scene */}
				<View
					pointerEvents="none"
					className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-black/60 to-transparent tv:h-40"
				/>
				<View
					pointerEvents="none"
					className={cn(
						"absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/85 via-black/50 via-40% to-transparent tv:h-3/5",
						entriesOpen && "tv:h-full",
					)}
				/>
				<Back
					showHref={showHref}
					meta={meta}
					className="absolute top-0 w-full"
					{...hoverControls}
				/>
				{!Platform.isTV && (
					<MiddleControls
						hasPrev={hasPrev}
						hasNext={hasNext}
						focusPlay={hiddenSeek === null}
						className="hidden touch:flex"
					/>
				)}
				<BottomControls
					meta={meta}
					chapters={chapters}
					hasPrev={hasPrev}
					hasNext={hasNext}
					serie={serie}
					entry={entry}
					onPlay={onPlay}
					entriesOpen={entriesOpen}
					setEntriesOpen={setEntriesOpen}
					setMenu={setMenu}
					setSeeking={setSeeking}
					hiddenSeek={hiddenSeek}
					onLayout={(e) => setBottomHeight(e.nativeEvent.layout.height)}
					className="absolute bottom-0 w-full"
					{...hoverControls}
				/>
			</TouchControls>
			<Animated.View
				pointerEvents="box-none"
				style={[
					{
						position: "absolute",
						right: insets.right + (Platform.isTV ? 64 : 32),
					},
					skipStyle,
				]}
			>
				<Suspense fallback={null}>
					<SkipChapterButton
						chapters={chapters}
						isVisible={controlsVisible}
						seekEnd={seekEnd}
						skipRef={skipChapter}
						next={next}
					/>
				</Suspense>
			</Animated.View>
			<PlayPauseOsd
				// the drag pauses while it seeks, and phones have the play button in the middle
				disabled={
					seeking || (!Platform.isTV && isTouchDevice() && controlsVisible)
				}
			/>
			{Platform.isTV && <IdleOverlay visible={idle} meta={meta} />}
		</FocusGroup>
	);
};

const IdleOverlay = ({
	visible,
	meta,
}: {
	visible: boolean;
	meta: ComponentProps<typeof Controls>["meta"];
}) => {
	const { t } = useTranslation();
	// always mounted, only faded: mounting it would come after the controls are
	// gone. it comes in while they go out so the eye follows it
	const style = useAnimatedStyle(() => ({
		opacity: withTiming(visible ? 1 : 0, { duration: visible ? 450 : 150 }),
	}));
	return (
		<Animated.View
			pointerEvents="none"
			className="absolute inset-0 bg-black/60"
			style={style}
		>
			<View className="absolute top-8 right-16">
				<Clock />
			</View>
			<View className="absolute bottom-16 left-16 w-3/5">
				<P className="font-headers text-xs font-semibold tracking-widest text-slate-300 uppercase dark:text-slate-300">
					{t("player.paused")}
				</P>
				{meta.logo ? (
					<Image
						src={meta.logo}
						quality="high"
						alt={meta.name}
						contentFit="contain"
						contentPosition="left bottom"
						className="mt-3 mb-4 h-20 w-90 rounded-none bg-transparent"
					/>
				) : (
					<P className="mt-2 mb-2 font-headers text-4xl font-bold text-slate-50 dark:text-slate-50">
						{meta.name}
					</P>
				)}
				{meta.entryName && meta.entryName !== meta.name && (
					<P className="font-headers text-2xl font-semibold text-slate-50 dark:text-slate-50">
						{[meta.entryNumber, meta.entryName].filter((x) => x).join(" · ")}
					</P>
				)}
				{meta.description && (
					<P
						numberOfLines={3}
						className="mt-2 text-lg text-slate-300 dark:text-slate-300"
					>
						{meta.description}
					</P>
				)}
				<IdleProgress />
			</View>
		</Animated.View>
	);
};

const IdleProgress = () => {
	const progress = usePlayerState("currentTime");
	const duration = usePlayerState("duration");
	return (
		<View className="mt-5 flex-row items-center gap-4">
			<ProgressText />
			<View className="h-1 w-60 overflow-hidden rounded-full bg-slate-50/25">
				<View
					className="h-full bg-accent"
					style={{
						width: `${duration ? (progress / duration) * 100 : 0}%`,
					}}
				/>
			</View>
			<ProgressText remaining />
		</View>
	);
};

export { LoadingIndicator } from "./misc";
