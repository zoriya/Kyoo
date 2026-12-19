import { useEffect, useEffectEvent } from "react";
import { Platform } from "react-native";
import { type OmniPlayer, usePlayer } from "react-native-omni";
import { type TVEvent, useTVEventHandler } from "~/primitives";
import { toggleFullscreen } from "./controls/misc";

type Action =
	| { type: "play" }
	| { type: "mute" }
	| { type: "fullscreen" }
	| { type: "seek"; value: number }
	| { type: "seekTo"; value: number }
	| { type: "seekPercent"; value: number }
	| { type: "volume"; value: number }
	| { type: "subtitle" }
	| { type: "prev" }
	| { type: "next" };

const reducer = (player: OmniPlayer, action: Action) => {
	switch (action.type) {
		case "play":
			if (player.isPlaying) player.pause();
			else player.play();
			break;
		case "prev":
			player.playPrev();
			break;
		case "next":
			player.playNext();
			break;
		case "mute":
			player.muted = !player.muted;
			break;
		case "fullscreen":
			toggleFullscreen();
			break;
		case "seek":
			player.seekBy(action.value);
			break;
		case "seekTo":
			player.currentTime = action.value;
			break;
		case "seekPercent":
			player.currentTime = (player.duration * action.value) / 100;
			break;
		case "volume":
			player.volume = Math.max(0, Math.min(player.volume + action.value, 1));
			break;
		case "subtitle": {
			if (player.subtitles.length === 0) break;
			// cycle off (-1) -> first -> ... -> last -> off
			const next = player.subtitles.findIndex((x) => x.selected) + 1;
			player.selectSubtitle(
				next >= player.subtitles.length ? undefined : player.subtitles[next],
			);
			break;
		}
	}
};

export const useKeyboard = () => {
	const player = usePlayer();
	useEffect(() => {
		if (Platform.OS !== "web") return;
		const handler = (event: KeyboardEvent) => {
			if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
				return;

			switch (event.key) {
				case " ":
				case "k":
				case "MediaPlay":
				case "MediaPause":
				case "MediaPlayPause":
					reducer(player, { type: "play" });
					break;

				case "m":
					reducer(player, { type: "mute" });
					break;

				case "ArrowLeft":
					reducer(player, { type: "seek", value: -5 });
					break;
				case "ArrowRight":
					reducer(player, { type: "seek", value: +5 });
					break;

				case "j":
					reducer(player, { type: "seek", value: -10 });
					break;
				case "l":
					reducer(player, { type: "seek", value: +10 });
					break;

				case "ArrowUp":
					reducer(player, { type: "volume", value: +0.05 });
					break;
				case "ArrowDown":
					reducer(player, { type: "volume", value: -0.05 });
					break;

				case "f":
					reducer(player, { type: "fullscreen" });
					break;

				case "v":
				case "c":
					reducer(player, { type: "subtitle" });
					break;

				case "n":
				case "N":
				case "MediaTrackNext":
					reducer(player, { type: "next" });
					break;

				case "p":
				case "P":
				case "MediaTrackPrevious":
					reducer(player, { type: "prev" });
					break;

				default:
					break;
			}
			switch (event.code) {
				case "Digit0":
					reducer(player, { type: "seekPercent", value: 0 });
					break;
				case "Digit1":
					reducer(player, { type: "seekPercent", value: 10 });
					break;
				case "Digit2":
					reducer(player, { type: "seekPercent", value: 20 });
					break;
				case "Digit3":
					reducer(player, { type: "seekPercent", value: 30 });
					break;
				case "Digit4":
					reducer(player, { type: "seekPercent", value: 40 });
					break;
				case "Digit5":
					reducer(player, { type: "seekPercent", value: 50 });
					break;
				case "Digit6":
					reducer(player, { type: "seekPercent", value: 60 });
					break;
				case "Digit7":
					reducer(player, { type: "seekPercent", value: 70 });
					break;
				case "Digit8":
					reducer(player, { type: "seekPercent", value: 80 });
					break;
				case "Digit9":
					reducer(player, { type: "seekPercent", value: 90 });
					break;
			}
		};

		document.addEventListener("keyup", handler);
		return () => document.removeEventListener("keyup", handler);
	}, [player]);
};

export const useRemoteKeys = ({
	controlsShown,
	idle,
	onIdlePlay,
	showControls,
	onHiddenSeek,
	onHiddenSelect,
}: {
	controlsShown: boolean;
	// the paused overlay is shown: a key only closes it, play resumes without the controls
	idle: boolean;
	onIdlePlay: () => void;
	showControls: () => void;
	// left/right while hidden: the seekbar comes up in seek mode and handles the arrow
	onHiddenSeek?: (arrow: { direction: number; held: boolean }) => void;
	// return true if the press was handled, play/pause is skipped then.
	onHiddenSelect?: () => boolean;
}) => {
	const player = usePlayer();

	useTVEventHandler(
		useEffectEvent((event: TVEvent) => {
			if (idle) {
				if (event.eventKeyAction === 0) return;
				if (["select", "play", "playPause"].includes(event.eventType))
					onIdlePlay();
				else showControls();
				return;
			}
			// rn can send both the press (0) and the release (1), only act once
			if (event.eventKeyAction === 0) {
				// a hold of left/right is only sent as a long press
				if (
					!controlsShown &&
					(event.eventType === "longLeft" || event.eventType === "longRight")
				) {
					showControls();
					onHiddenSeek?.({
						direction: event.eventType === "longLeft" ? -1 : 1,
						held: true,
					});
				}
				return;
			}
			const hidden = !controlsShown;
			showControls();

			switch (event.eventType) {
				case "playPause":
					reducer(player, { type: "play" });
					break;
				case "play":
					player.play();
					break;
				case "pause":
					player.pause();
					break;
				case "next":
					reducer(player, { type: "next" });
					break;
				case "previous":
					reducer(player, { type: "prev" });
					break;
				case "rewind":
					reducer(player, { type: "seek", value: -10 });
					break;
				case "fastForward":
					reducer(player, { type: "seek", value: +10 });
					break;
				case "select":
					if (hidden && !onHiddenSelect?.()) reducer(player, { type: "play" });
					break;
				case "left":
				case "right":
					if (hidden)
						onHiddenSeek?.({
							direction: event.eventType === "left" ? -1 : 1,
							held: false,
						});
					break;
			}
		}),
	);
};
