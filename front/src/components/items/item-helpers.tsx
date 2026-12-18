import Bookmark from "@material-symbols/svg-400/rounded/bookmark-fill.svg";
import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import Close from "@material-symbols/svg-400/rounded/close-fill.svg";
import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import Replay from "@material-symbols/svg-400/rounded/replay.svg";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { WatchStatusV } from "~/models";
import { Icon, P } from "~/primitives";
import { cn } from "~/utils";

const statuses = {
	completed: {
		icon: Check,
		bg: "bg-sky-500",
		fill: "fill-sky-500 dark:fill-sky-500",
	},
	watching: {
		icon: PlayArrow,
		bg: "bg-emerald-500",
		fill: "fill-emerald-500 dark:fill-emerald-500",
	},
	rewatching: {
		icon: Replay,
		bg: "bg-teal-500",
		fill: "fill-teal-500 dark:fill-teal-500",
	},
	dropped: {
		icon: Close,
		bg: "bg-rose-500",
		fill: "fill-rose-500 dark:fill-rose-500",
	},
	planned: {
		icon: Bookmark,
		bg: "bg-amber-500",
		fill: "fill-amber-500 dark:fill-amber-500",
	},
};

export const ItemWatchStatus = ({
	watchStatus,
	availableCount,
	seenCount,
}: {
	watchStatus?: WatchStatusV | null;
	availableCount?: number | null;
	seenCount?: number | null;
}) => {
	const { t } = useTranslation();

	if (!watchStatus && !availableCount) return null;

	const status = watchStatus ? statuses[watchStatus] : null;
	return (
		<View
			className={cn(
				"absolute top-2 left-2 h-4 min-w-4 flex-row items-center overflow-hidden rounded-full",
				"shadow-[0_0_0_2px_rgba(15,15,25,.45)] transition-all duration-200",
				status ? status.bg : "opacity-0",
				"web:group-highlighted:h-5.5 web:group-highlighted:bg-gray-950/85 web:group-highlighted:pr-2 web:group-highlighted:pl-1.5 web:group-highlighted:opacity-100",
			)}
		>
			{status && (
				<Icon
					icon={status.icon}
					className={cn(
						"h-3 w-0 opacity-0 transition-all duration-200",
						"web:group-highlighted:mr-1 web:group-highlighted:w-3 web:group-highlighted:opacity-100",
						status.fill,
					)}
				/>
			)}
			<P
				className={cn(
					"max-w-0 overflow-hidden text-[11px] font-semibold whitespace-nowrap text-slate-200 opacity-0 transition-all duration-200 dark:text-slate-200",
					"web:group-highlighted:max-w-32 web:group-highlighted:opacity-100",
				)}
			>
				{[
					watchStatus && t(`profile.statuses.${watchStatus}`),
					availableCount && `${seenCount ?? 0}/${availableCount}`,
				]
					.filter((x) => x)
					.join(" · ")}
			</P>
		</View>
	);
};
