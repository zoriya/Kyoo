import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
	BackHandler,
	type GestureResponderEvent,
	Platform,
	View,
	type ViewInstance,
	type ViewProps,
} from "react-native";
import { cn } from "~/utils";
import { FocusGroup, type TVEvent, useTVEventHandler } from "./focus";
import { P } from "./text";

export const Slider = ({
	progress,
	subtleProgress,
	max = 100,
	step,
	seekOnFocus,
	segments,
	setProgress,
	startSeek,
	endSeek,
	cancelSeek,
	onHover,
	onMeasure,
	className,
	...props
}: {
	progress: number;
	max?: number;
	step?: number;
	// steps (-1 or 1) to seek by once the slider gets the focus, continuously if held
	seekOnFocus?: { direction: number; held: boolean };
	subtleProgress?: number;
	segments?: { start: number; end: number; label?: string }[];
	setProgress: (progress: number) => void;
	startSeek?: () => void;
	endSeek?: () => void;
	cancelSeek?: () => void;
	onHover?: (
		position: number | null,
		layout: { x: number; y: number; width: number; height: number },
	) => void;
	// layout of the slider, relative to the page
	onMeasure?: (layout: {
		x: number;
		y: number;
		width: number;
		height: number;
	}) => void;
} & Partial<ViewProps>) => {
	const ref = useRef<ViewInstance>(null);
	const [layout, setLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });
	const [isSeeking, setSeek] = useState(false);
	const [isHover, setHover] = useState(false);
	const [isFocus, setFocus] = useState(false);
	const smallBar = !(isSeeking || isHover || isFocus);
	const parts = segments?.length ? segments : [{ start: 0, end: max }];

	const change = (event: GestureResponderEvent) => {
		event.preventDefault();
		const locationX = Platform.select({
			android: event.nativeEvent.pageX - layout.x,
			default: event.nativeEvent.locationX,
		});
		setProgress(Math.max(0, Math.min(locationX / layout.width, 1)) * max);
	};

	const commit = useRef<NodeJS.Timeout | number | null>(null);
	useEffect(() => {
		return () => {
			if (commit.current) clearTimeout(commit.current);
		};
	}, []);
	// endSeek must be read when the timeout fires, it closes over the seek value
	const end = useEffectEvent(() => {
		commit.current = null;
		setSeek(false);
		endSeek?.();
	});
	const move = useEffectEvent((offset: number) => {
		if (!isSeeking) {
			setSeek(true);
			startSeek?.();
		}
		setProgress(Math.max(0, Math.min(progress + offset, max)));
		if (commit.current) clearTimeout(commit.current);
		commit.current = setTimeout(end, Platform.isTV ? 1500 : 500);
	});

	const s = step ?? 0.05 * max;
	// direction of the arrow being held (-1 or 1), 0 when none is
	const [held, setHeld] = useState(0);
	useEffect(() => {
		if (!held) return;
		const start = Date.now();
		move(held * s);
		// speed up the longer the key is held: x2 every second, up to x16
		const interval = setInterval(() => {
			const elapsed = Date.now() - start;
			move(held * s * Math.min(2 ** Math.floor(elapsed / 1000), 16));
		}, 100);
		return () => clearInterval(interval);
	}, [held, s]);

	// back drops the pending seek instead of leaving the page
	const cancel = useEffectEvent(() => {
		console.log("cancel");
		if (commit.current) clearTimeout(commit.current);
		commit.current = null;
		setHeld(0);
		setSeek(false);
		cancelSeek?.();
		return true;
	});
	useEffect(() => {
		// registered once the seek starts so it runs before the page's own back handlers
		if (!Platform.isTV || !isSeeking) return;
		const sub = BackHandler.addEventListener("hardwareBackPress", () =>
			cancel(),
		);
		return () => sub.remove();
	}, [isSeeking]);

	const pendingSeek = useRef(seekOnFocus && { ...seekOnFocus });
	useEffect(() => {
		const arrow = pendingSeek.current;
		if (!isFocus || !arrow) return;
		pendingSeek.current = undefined;
		if (arrow.held) setHeld(arrow.direction);
		else move(arrow.direction * s);
	}, [isFocus, s]);

	useTVEventHandler(
		useEffectEvent((event: TVEvent) => {
			// the hold may end before the slider got the focus
			if (
				pendingSeek.current &&
				event.eventKeyAction !== 0 &&
				(event.eventType === "longLeft" || event.eventType === "longRight")
			)
				pendingSeek.current.held = false;
			if (!isFocus) return;
			switch (event.eventType) {
				case "left":
				case "right":
					if (event.eventKeyAction !== 0)
						move(event.eventType === "left" ? -s : s);
					break;
				case "longLeft":
				case "longRight":
					if (event.eventKeyAction !== 0) setHeld(0);
					else setHeld(event.eventType === "longLeft" ? -1 : 1);
					break;
			}
		}),
	);

	return (
		// left/right seek, they must not also move the focus out of the slider
		<FocusGroup autoFocus trapFocusLeft trapFocusRight>
			<View
				ref={ref}
				onMouseEnter={() => setHover(true)}
				onMouseLeave={() => {
					setHover(false);
					onHover?.(null, layout);
				}}
				// @ts-expect-error Web only
				onMouseMove={(e) =>
					onHover?.(
						Math.max(
							0,
							Math.min((e.clientX - layout.x) / layout.width, 1) * max,
						),
						layout,
					)
				}
				tabIndex={0}
				focusable
				collapsable={false}
				onFocus={() => setFocus(true)}
				onBlur={() => {
					setFocus(false);
					setHeld(0);
				}}
				onStartShouldSetResponder={() => true}
				onResponderGrant={() => {
					setSeek(true);
					startSeek?.call(null);
				}}
				onResponderRelease={() => {
					setSeek(false);
					endSeek?.call(null);
				}}
				onResponderStart={change}
				onResponderMove={change}
				onLayout={() =>
					ref.current?.measure((_, __, width, height, pageX, pageY) => {
						const layout = { width, height, x: pageX, y: pageY };
						setLayout(layout);
						onMeasure?.(layout);
					})
				}
				onKeyDown={(e) => {
					const { code, repeat } = e.nativeEvent;
					const direction =
						code === "ArrowLeft" ? -1 : code === "ArrowRight" ? 1 : 0;
					if (!direction) return;
					if (repeat) setHeld(direction);
					else move(direction * s);
				}}
				onKeyUp={(e) => {
					const { code } = e.nativeEvent;
					if (code !== "ArrowLeft" && code !== "ArrowRight") return;
					// the player's shortcuts would also seek on arrows
					e.stopPropagation();
					setHeld(0);
				}}
				className={cn(
					"cursor-pointer justify-center py-2 outline-0",
					className,
				)}
				{...props}
			>
				<View
					pointerEvents="none"
					className="h-2 w-full flex-row gap-1 tv:h-2.5"
				>
					{parts.map((part, i) => {
						const len = Math.max(part.end - part.start, Number.EPSILON);
						const done =
							`${Math.max(0, Math.min((progress - part.start) / len, 1)) * 100}%` as const;
						const buffered =
							`${Math.max(0, Math.min(((subtleProgress ?? 0) - part.start) / len, 1)) * 100}%` as const;
						const here =
							progress >= part.start &&
							(progress < part.end || i === parts.length - 1);
						return (
							<View
								key={part.start}
								className="h-full justify-center"
								style={{ flexGrow: len, flexBasis: 0 }}
							>
								{part.label && (
									<P
										className={cn(
											"absolute bottom-full left-0 mb-2 w-40 font-headers text-[10px] font-semibold tracking-widest uppercase",
											"text-slate-400 transition-opacity dark:text-slate-400",
											smallBar && "opacity-0",
										)}
									>
										{part.label}
									</P>
								)}
								<View
									className={cn(
										"w-full overflow-hidden rounded-full bg-slate-50/25",
										smallBar ? "h-1 tv:h-1.5" : "h-2 tv:h-2.5",
									)}
								>
									{subtleProgress !== undefined && (
										<View
											className="absolute left-0 h-full bg-slate-50/25"
											style={{ width: buffered }}
										/>
									)}
									<View
										className="absolute left-0 h-full bg-accent"
										style={{ width: done }}
									/>
								</View>
								{here && (
									<View
										className={cn(
											"absolute top-1/2 -mt-2 -ml-2 h-4 w-4 rounded-full border-3 border-accent bg-slate-50",
											"tv:-mt-2.5 tv:-ml-2.5 tv:h-5 tv:w-5",
											smallBar && "opacity-0",
										)}
										style={{ left: done }}
									/>
								)}
							</View>
						);
					})}
				</View>
			</View>
		</FocusGroup>
	);
};
