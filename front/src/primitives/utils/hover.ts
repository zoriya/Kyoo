import { useEffect, useState } from "react";
import { Platform } from "react-native";

let preventHover = false;
let hoverTimeout: NodeJS.Timeout | number;

export const useMobileHover = () => {
	useEffect(() => {
		if (Platform.OS !== "web") return;

		const enableHover = () => {
			if (preventHover) return;
			document.body.classList.remove("noHover");
		};

		const disableHover = () => {
			if (hoverTimeout) clearTimeout(hoverTimeout);
			preventHover = true;
			hoverTimeout = setTimeout(() => {
				preventHover = false;
			}, 1000);
			document.body.classList.add("noHover");
		};

		document.addEventListener("touchstart", disableHover, true);
		document.addEventListener("mousemove", enableHover, true);
		return () => {
			document.removeEventListener("touchstart", disableHover);
			document.removeEventListener("mousemove", enableHover);
		};
	}, []);
};

export const isTouchDevice = () => {
	if (Platform.OS !== "web") return true;
	if (typeof window === "undefined") return false;
	return document.body.classList.contains("noHover");
};

export const useHighlighted = () => {
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	return [
		hovered || focused,
		{
			// not onHoverIn/Out: nested pressables steal their parent's hover
			onPointerEnter: () => setHovered(true),
			onPointerLeave: () => setHovered(false),
			onFocus: () => setFocused(true),
			onBlur: (e: unknown) => {
				// on web, focusing a child blurs its parent
				const { currentTarget, relatedTarget } = e as {
					currentTarget?: Element;
					relatedTarget?: Node | null;
				};
				if (relatedTarget && currentTarget?.contains?.(relatedTarget)) return;
				setFocused(false);
			},
		},
	] as const;
};
