import PauseIcon from "@material-symbols/svg-400/rounded/pause-fill.svg?raw";
import PlayIcon from "@material-symbols/svg-400/rounded/play_arrow-fill.svg?raw";
import { castMediaPlayerShadow, getVideoElement } from "./cast";

const { EventType, DetailedErrorCode } = cast.framework.events;

const byId = <T extends HTMLElement = HTMLElement>(id: string): T =>
	document.getElementById(id) as T;

const formatTime = (seconds?: number, reference = seconds): string => {
	if (seconds === undefined || !Number.isFinite(seconds)) return "??:??";
	const pad = (n: number) => Math.floor(n).toString().padStart(2, "0");
	const showHours = seconds >= 3600 || (reference ?? 0) >= 3600;
	const hms = `${pad(seconds / 3600)}:${pad((seconds / 60) % 60)}:${pad(seconds % 60)}`;
	return showHours ? hms : `${pad((seconds / 60) % 60)}:${pad(seconds % 60)}`;
};

const describeError = (e: framework.events.ErrorEvent): string => {
	const C = DetailedErrorCode;
	switch (e.detailedErrorCode) {
		case C.LOAD_FAILED:
		case C.LOAD_INTERRUPTED:
			return "Could not load this video. It may be unavailable or you may not be signed in.";
		case C.MEDIA_SRC_NOT_SUPPORTED:
		case C.MEDIA_UNKNOWN:
			return "This video format is not supported by your Chromecast.";
		case C.MEDIA_DECODE:
		case C.SOURCE_BUFFER_FAILURE:
			return "Your Chromecast could not decode this video.";
		case C.NETWORK_UNKNOWN:
		case C.SEGMENT_NETWORK:
		case C.HLS_NETWORK_MASTER_PLAYLIST:
		case C.HLS_NETWORK_PLAYLIST:
		case C.HLS_NETWORK_KEY_LOAD:
		case C.HLS_NETWORK_INVALID_SEGMENT:
		case C.DASH_NETWORK:
			return "Network error while streaming. Check the connection to your server.";
		case C.MANIFEST_UNKNOWN:
		case C.HLS_MANIFEST_MASTER:
		case C.HLS_MANIFEST_PLAYLIST:
		case C.DASH_MANIFEST_UNKNOWN:
		case C.DASH_MANIFEST_NO_PERIODS:
		case C.DASH_MANIFEST_NO_MIMETYPE:
			return "The video stream could not be read (invalid manifest).";
		case C.HLS_SEGMENT_PARSING:
		case C.SEGMENT_UNKNOWN:
			return "A video segment failed to load or parse.";
		default:
			return `Playback failed (error ${e.detailedErrorCode ?? "unknown"}).`;
	}
};

const stringifyError = (value: unknown): string => {
	if (value == null) return "";
	if (value instanceof Error)
		return value.stack ?? `${value.name}: ${value.message}`;
	if (typeof value !== "object") return String(value);
	const seen = new WeakSet<object>();
	try {
		return JSON.stringify(
			value,
			(_key, val) => {
				if (val instanceof Error)
					return { name: val.name, message: val.message, stack: val.stack };
				if (typeof val === "object" && val !== null) {
					if (seen.has(val)) return "[Circular]";
					seen.add(val);
				}
				return val;
			},
			2,
		);
	} catch {
		return String(value);
	}
};

const errorDetail = (e: framework.events.ErrorEvent): string => {
	const parts: string[] = [];
	if (e.detailedErrorCode != null)
		parts.push(`detailedErrorCode: ${e.detailedErrorCode}`);
	const underlying = stringifyError(
		(e as unknown as { error?: unknown }).error,
	);
	if (underlying) parts.push(underlying);
	return parts.join("\n");
};

// paused that long, the controls make room for what's playing
const IDLE_DELAY = 8_000;

export type Chapter = { startTime: number; endTime: number };

export class ReceiverUi {
	#el = {
		splash: byId("splash"),
		controls: byId("controls"),
		idle: byId("idle"),
		loading: byId("loading"),
		osd: byId("osd-icon"),
		logos: [
			...document.querySelectorAll<HTMLImageElement>(".logo"),
		] as HTMLImageElement[],
		showNames: [...document.querySelectorAll<HTMLElement>(".show-name")],
		entryNumber: document.querySelector(".entry-number") as HTMLElement,
		entryName: document.querySelector(".entry-name") as HTMLElement,
		idleEntry: byId("idle-entry"),
		idleDescription: byId("idle-description"),
		clockTimes: [...document.querySelectorAll<HTMLElement>(".clock-time")],
		clockEnds: [...document.querySelectorAll<HTMLElement>(".clock-ends")],
		timeCurrent: byId("time-current"),
		timeLeft: byId("time-left"),
		segments: byId("segments"),
		idleCurrent: byId("idle-current"),
		idleLeft: byId("idle-left"),
		idleFill: byId("idle-fill"),
		error: byId("error"),
		errorTitle: byId("error-title"),
		errorMessage: byId("error-message"),
		errorDetail: byId("error-detail"),
	};
	#hideTimer: ReturnType<typeof setTimeout> | null = null;
	#idleTimer: ReturnType<typeof setTimeout> | null = null;
	#pendingLoad = false;
	#paused = false;
	#ignorePause = false;
	#duration: number | null = null;
	#chapters: Chapter[] = [];
	#parts: {
		start: number;
		end: number;
		fill: HTMLElement;
		buffer: HTMLElement;
	}[] = [];
	#timeLeft: number | null = null;

	#showName = "";
	#entryName = "";

	constructor() {
		setInterval(() => this.#syncClock(), 15_000);
		this.#syncClock();
	}

	#setLogo(logo: string | null): void {
		for (const img of this.#el.logos) {
			if (logo) img.src = logo;
			else img.removeAttribute("src");
			img.hidden = !logo;
			img.onerror = logo ? () => this.#setLogo(null) : null;
		}
		// the logo says the show's name, and a movie's name is the show's
		for (const name of this.#el.showNames)
			name.textContent =
				!logo && this.#showName !== this.#entryName ? this.#showName : "";
	}

	dismissSplash(): void {
		this.#el.splash.classList.add("gone");
	}

	reset(): void {
		this.#el.splash.classList.remove("gone");
		this.clearMetadata();
		this.setLoading(false);
		this.setPaused(false);
		this.show();
	}

	setMetadata({
		showName,
		logo,
		displayNumber,
		entryName,
		description,
	}: {
		showName: string;
		logo: string | null;
		displayNumber: string;
		entryName: string;
		description: string | null;
	}): void {
		this.#showName = showName;
		this.#entryName = entryName;
		this.#setLogo(logo);
		this.#el.entryNumber.textContent = displayNumber;
		this.#el.entryName.textContent = entryName;
		this.#el.idleEntry.textContent =
			entryName && entryName !== showName
				? [displayNumber, entryName].filter((x) => x).join(" · ")
				: "";
		this.#el.idleDescription.textContent = description ?? "";
	}

	setDuration(duration: number | null): void {
		this.#duration = duration;
		this.#buildSegments();
	}

	setChapters(chapters: Chapter[]): void {
		this.#chapters = chapters;
		this.#buildSegments();
	}

	clearMetadata(): void {
		this.#pendingLoad = true;
		this.#duration = null;
		this.#timeLeft = null;
		this.#chapters = [];
		this.setMetadata({
			showName: "",
			logo: null,
			displayNumber: "",
			entryName: "",
			description: null,
		});
		this.#buildSegments();
		this.#el.timeCurrent.textContent = "00:00";
		this.#el.timeLeft.textContent = "";
		this.#el.idleCurrent.textContent = "";
		this.#el.idleLeft.textContent = "";
		this.#el.idleFill.style.width = "0%";
	}

	setLoading(isLoading: boolean): void {
		this.#el.loading.style.display = isLoading ? "flex" : "none";
	}

	// the receiver's own pauses (to load subtitles) shouldn't look like the user's
	ignoreNextPause(): void {
		this.#ignorePause = true;
	}

	setPaused(isPaused: boolean): void {
		if (this.#paused === isPaused) return;
		this.#paused = isPaused;
		if (this.#idleTimer) clearTimeout(this.#idleTimer);
		this.#idleTimer = null;
		if (!isPaused) {
			this.#el.idle.classList.remove("shown");
			return;
		}
		this.#flash(PauseIcon);
		this.show();
		this.#idleTimer = setTimeout(() => {
			// the same frame: the overlay comes in while the controls go out
			this.#el.controls.classList.remove("shown");
			this.#el.idle.classList.add("shown");
		}, IDLE_DELAY);
	}

	showError(message: string, detail = "", title = "Playback error"): void {
		this.setLoading(false);
		this.#el.errorTitle.textContent = title;
		this.#el.errorMessage.textContent = message;
		this.#el.errorDetail.textContent = detail;
		this.#el.errorDetail.hidden = !detail;
		this.#el.error.hidden = false;
	}

	clearError(): void {
		this.#el.error.hidden = true;
	}

	bindTo(player: framework.PlayerManager): void {
		player.addEventListener(EventType.PLAYER_LOAD_COMPLETE, () => {
			this.#pendingLoad = false;
			this.#paused = false;
			this.setLoading(false);
			this.clearError();
			this.#syncProgress(player);
			this.show();
		});
		player.addEventListener(EventType.TIME_UPDATE, () =>
			this.#syncProgress(player),
		);
		player.addEventListener(EventType.BUFFERING, (e) => {
			this.setLoading(e.isBuffering === true);
		});
		player.addEventListener(EventType.PLAYING, () => {
			this.#ignorePause = false;
			const wasPaused = this.#paused;
			const wasIdle = this.#el.idle.classList.contains("shown");
			this.setLoading(false);
			this.setPaused(false);
			this.clearError();
			if (wasPaused) this.#flash(PlayIcon);
			// the controls were only up for the pause: resuming drops them
			if (wasIdle) this.#el.controls.classList.remove("shown");
			else this.hideSoon(wasPaused ? 300 : undefined);
		});
		player.addEventListener(EventType.PAUSE, () => {
			if (this.#ignorePause) {
				this.#ignorePause = false;
				return;
			}
			this.setPaused(true);
		});
		player.addEventListener(EventType.ERROR, (e) => {
			if (e.detailedErrorCode === DetailedErrorCode.LOAD_INTERRUPTED) return;
			this.showError(describeError(e), errorDetail(e));
		});
	}

	#flash(icon: string): void {
		const osd = this.#el.osd;
		osd.innerHTML = icon;
		osd.animate(
			[
				{ opacity: 0, transform: "scale(0.85)" },
				{ opacity: 1, transform: "scale(1)", offset: 0.2 },
				{ opacity: 0, transform: "scale(1.08)" },
			],
			{ duration: 700, easing: "ease-out" },
		);
	}

	#buildSegments(): void {
		const duration = this.#duration;
		this.#el.segments.textContent = "";
		this.#parts = [];
		if (!duration) return;
		// one part per chapter, with the holes between them filled
		const ranges: { start: number; end: number }[] = [];
		let at = 0;
		for (const chapter of [...this.#chapters].sort(
			(a, b) => a.startTime - b.startTime,
		)) {
			const start = Math.max(chapter.startTime, at);
			const end = Math.min(chapter.endTime, duration);
			if (end <= start) continue;
			if (start > at) ranges.push({ start: at, end: start });
			ranges.push({ start, end });
			at = end;
		}
		if (at < duration) ranges.push({ start: at, end: duration });
		for (const { start, end } of ranges) {
			const segment = document.createElement("div");
			segment.className = "segment";
			segment.style.flexGrow = `${end - start}`;
			const buffer = document.createElement("div");
			buffer.className = "segment-buffer";
			const fill = document.createElement("div");
			fill.className = "segment-fill";
			segment.append(buffer, fill);
			this.#el.segments.append(segment);
			this.#parts.push({ start, end, fill, buffer });
		}
	}

	#syncProgress(player: framework.PlayerManager): void {
		if (this.#pendingLoad) return;
		const video = getVideoElement();
		let buffered = 0;
		try {
			if (video?.buffered.length)
				buffered = video.buffered.end(video.buffered.length - 1);
		} catch {
			// nothing buffered
		}
		const currentTime = player.getCurrentTimeSec();
		const dur = this.#duration ?? (player.getDurationSec() || null);
		if (dur && !this.#parts.length) {
			this.#duration = dur;
			this.#buildSegments();
		}
		const pct = (value: number, start: number, end: number) =>
			`${Math.max(0, Math.min((value - start) / Math.max(end - start, 1e-6), 1)) * 100}%`;
		for (const part of this.#parts) {
			part.fill.style.width = pct(currentTime, part.start, part.end);
			part.buffer.style.width = pct(buffered, part.start, part.end);
		}
		const current = formatTime(currentTime, dur ?? undefined);
		const left = dur
			? `−${formatTime(Math.max(0, dur - currentTime), dur)}`
			: "";
		this.#el.timeCurrent.textContent = current;
		this.#el.timeLeft.textContent = left;
		this.#el.idleCurrent.textContent = current;
		this.#el.idleLeft.textContent = left;
		this.#el.idleFill.style.width = dur ? pct(currentTime, 0, dur) : "0%";
		this.#timeLeft = dur
			? (dur - currentTime) / (player.getPlaybackRate() || 1)
			: null;
		this.#syncClock();
	}

	#syncClock(): void {
		const format = (date: Date) =>
			date.toLocaleTimeString(undefined, {
				hour: "2-digit",
				minute: "2-digit",
			});
		const now = new Date();
		const left = this.#pendingLoad ? null : this.#timeLeft;
		for (const el of this.#el.clockTimes) el.textContent = format(now);
		for (const el of this.#el.clockEnds)
			el.textContent =
				left !== null
					? `Ends at ${format(new Date(now.getTime() + left * 1000))}`
					: "";
	}

	show(): void {
		this.#el.controls.classList.add("shown");
		if (this.#hideTimer) clearTimeout(this.#hideTimer);
	}

	hideSoon(delay = 5_000): void {
		if (this.#hideTimer) clearTimeout(this.#hideTimer);
		this.#hideTimer = setTimeout(() => {
			this.#el.controls.classList.remove("shown");
		}, delay);
	}

	// Hide CAF's own controls/splash/logo/spinner so only our overlay shows; its
	// shadow root appears only after CAF init, so poll for it.
	hideCafChrome(): void {
		const inject = () => {
			const root = castMediaPlayerShadow();
			if (!root) return false;
			if (root.getElementById("kyoo-hide")) return true;
			const style = document.createElement("style");
			style.id = "kyoo-hide";
			style.textContent =
				"tv-overlay,.spinner,#logo,#splash,.slideshow{display:none!important}";
			root.appendChild(style);
			return true;
		};
		const timer = setInterval(() => {
			if (inject()) clearInterval(timer);
		}, 200);
	}
}
