import CastConnected from "@material-symbols/svg-400/rounded/cast_connected-fill.svg";
import Cast from "@material-symbols/svg-400/rounded/cast-fill.svg";
import FullscreenExit from "@material-symbols/svg-400/rounded/fullscreen_exit-fill.svg";
import Fullscreen from "@material-symbols/svg-400/rounded/fullscreen-fill.svg";
import Pause from "@material-symbols/svg-400/rounded/pause-fill.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import VolumeDown from "@material-symbols/svg-400/rounded/volume_down-fill.svg";
import VolumeMute from "@material-symbols/svg-400/rounded/volume_mute-fill.svg";
import VolumeOff from "@material-symbols/svg-400/rounded/volume_off-fill.svg";
import VolumeUp from "@material-symbols/svg-400/rounded/volume_up-fill.svg";
import { type ComponentProps, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { type PressableProps, View } from "react-native";
import { usePlayer, usePlayerState } from "react-native-omni";
import { IconButton, Slider, Spinner, tooltip } from "~/primitives";
import { cn } from "~/utils";
import { setPlayerMuted, setPlayerVolume } from "../imperative";

export const PlayButton = (
	props: Partial<ComponentProps<typeof IconButton<PressableProps>>>,
) => {
	const { t } = useTranslation();

	const player = usePlayer();
	const playing = usePlayerState("isPlaying");

	return (
		<IconButton
			icon={playing ? Pause : PlayArrow}
			onPress={() => {
				if (playing) player.pause();
				else player.play();
			}}
			{...tooltip(playing ? t("player.pause") : t("player.play"), true)}
			{...props}
		/>
	);
};

export const CastButton = (
	props: Partial<ComponentProps<typeof IconButton<PressableProps>>>,
) => {
	const { t } = useTranslation();

	const player = usePlayer();
	const castStatus = usePlayerState("castStatus");

	if (
		!castStatus ||
		castStatus === "unavailable" ||
		castStatus === "unsupported"
	)
		return null;

	const active = castStatus === "connected" || castStatus === "connecting";
	return (
		<IconButton
			icon={active ? CastConnected : Cast}
			onPress={() => player.toggleCastStatus()}
			{...tooltip(active ? t("player.stop-cast") : t("player.cast"), true)}
			{...props}
		/>
	);
};

export const toggleFullscreen = async (set?: boolean) => {
	set ??= document.fullscreenElement === null;
	try {
		if (set) {
			await document.body.requestFullscreen({ navigationUI: "hide" });
			await screen.orientation.lock("landscape");
		} else {
			if (document.fullscreenElement) await document.exitFullscreen();
			screen.orientation.unlock();
		}
	} catch (e) {
		console.error("failed to toggle fullscreen", e);
	}
};

export const FullscreenButton = (
	props: Partial<ComponentProps<typeof IconButton<PressableProps>>>,
) => {
	// this is a web only component
	const { t } = useTranslation();

	const [fullscreen, setFullscreen] = useState(false);
	useEffect(() => {
		const update = () => setFullscreen(document.fullscreenElement !== null);
		document.addEventListener("fullscreenchange", update);
		return () => document.removeEventListener("fullscreenchange", update);
	}, []);

	return (
		<IconButton
			icon={fullscreen ? FullscreenExit : Fullscreen}
			onPress={() => toggleFullscreen()}
			{...tooltip(t("player.fullscreen"), true)}
			{...props}
		/>
	);
};

export const VolumeSlider = ({
	className,
	iconClassName,
	...props
}: {
	className?: string;
	iconClassName?: string;
}) => {
	const { t } = useTranslation();

	const player = usePlayer();
	const volume = usePlayerState("volume");
	const muted = usePlayerState("muted");
	const [hover, setHover] = useState(false);
	const [focus, setFocus] = useState(false);

	return (
		<View
			onPointerEnter={() => setHover(true)}
			onPointerLeave={() => setHover(false)}
			// the focus of the children bubbles up
			onFocus={() => setFocus(true)}
			onBlur={() => setFocus(false)}
			className={cn("flex-row items-center max-sm:hidden", className)}
			{...props}
		>
			<IconButton
				icon={
					muted || volume === 0
						? VolumeOff
						: volume < 0.25
							? VolumeMute
							: volume < 0.65
								? VolumeDown
								: VolumeUp
				}
				onPress={() => {
					setPlayerMuted(player, !muted);
				}}
				iconClassName={iconClassName}
				{...tooltip(t("player.mute"), true)}
			/>
			<View
				className={cn(
					"overflow-hidden transition-[width] duration-150",
					hover || focus ? "w-26" : "w-0",
				)}
			>
				<Slider
					progress={volume * 100}
					setProgress={(vol) => {
						setPlayerVolume(player, vol / 100);
					}}
					className="mx-2.5 w-20"
					{...tooltip(t("player.volume"), true)}
				/>
			</View>
		</View>
	);
};

export const LoadingIndicator = () => {
	const status = usePlayerState("status");
	const isLoading = status === "loading";

	if (!isLoading) return null;

	// Make the loader indicator be a border for the play button on touch devices (72px)
	return (
		<View className="pointer-events-none absolute inset-0 items-center justify-center">
			<Spinner size={72} />
		</View>
	);
};
