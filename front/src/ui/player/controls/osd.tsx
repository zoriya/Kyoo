import Pause from "@material-symbols/svg-400/rounded/pause-fill.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { usePlayerState } from "react-native-omni";
import Animated, {
	interpolate,
	useAnimatedStyle,
	useSharedValue,
	withSequence,
	withTiming,
} from "react-native-reanimated";
import { Icon } from "~/primitives";
import { useQueryState } from "~/utils";

export const PlayPauseOsd = ({ disabled }: { disabled: boolean }) => {
	const [slug] = useQueryState<string>("slug", undefined!);
	const playing = usePlayerState("isPlaying");
	const [shown, setShown] = useState<"play" | "pause">("pause");
	const progress = useSharedValue(1);
	const last = useRef(playing);
	const armed = useRef(playing);
	const lastSlug = useRef(slug);

	useEffect(() => {
		if (disabled) armed.current = false;
	}, [disabled]);

	useEffect(() => {
		// a new video starts playing on its own, not from the user
		if (lastSlug.current !== slug) {
			lastSlug.current = slug;
			armed.current = false;
		}
		if (last.current === playing) return;
		last.current = playing;
		if (!armed.current) {
			armed.current = playing;
			return;
		}
		setShown(playing ? "play" : "pause");
		// one animation: on native two sets in the same frame only keep the last
		progress.set(
			withSequence(
				withTiming(0, { duration: 0 }),
				withTiming(1, { duration: 700 }),
			),
		);
	}, [playing, slug, progress]);

	const style = useAnimatedStyle(() => ({
		opacity: interpolate(progress.get(), [0, 0.2, 1], [0, 1, 0]),
		transform: [
			{ scale: interpolate(progress.get(), [0, 0.2, 1], [0.85, 1, 1.08]) },
		],
	}));

	// always mounted: on slow tvs, mounting it would take longer than the animation
	return (
		<View
			pointerEvents="none"
			className="absolute inset-0 items-center justify-center"
		>
			<Animated.View style={style}>
				<View className="h-22 w-22 items-center justify-center rounded-full bg-black/40">
					<Icon
						icon={shown === "pause" ? Pause : PlayArrow}
						className="h-11 w-11 fill-slate-200 dark:fill-slate-200"
					/>
				</View>
			</Animated.View>
		</View>
	);
};
