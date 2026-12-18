import {
	type ComponentProps,
	Suspense,
	useCallback,
	useRef,
	useState,
} from "react";
import { Platform, View, type ViewProps } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Chapter, Entry, KImage, Serie } from "~/models";
import { FocusGroup, useTVEventHandler } from "~/primitives";
import { cn } from "~/utils";
import { Back } from "./back";
import { BottomControls } from "./bottom-controls";
import { MiddleControls } from "./middle-controls";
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
	const [bottomHeight, setBottomHeight] = useState(0);
	const [hiddenSeek, setHiddenSeek] = useState<{
		direction: number;
		held: boolean;
	} | null>(null);
	const skipChapter = useRef<(() => void) | null>(null);
	const [entriesOpen, setEntriesOpen] = useState(false);

	useTVEventHandler((event) => {
		if (event.eventType !== "down" || event.eventKeyAction === 0) return;
		if (!controlsVisible && serie) setEntriesOpen(true);
	});
	const insets = useSafeAreaInsets();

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

	const onVisibilityChange = useCallback((visible: boolean) => {
		setControlsVisible(visible);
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
				layout={LinearTransition.duration(300)}
				style={{
					position: "absolute",
					right: insets.right + (Platform.isTV ? 64 : 32),
					bottom:
						bottomHeight && (controlsVisible || isPhone)
							? bottomHeight + 16
							: insets.bottom + 32,
				}}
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
		</FocusGroup>
	);
};

export { LoadingIndicator } from "./misc";
