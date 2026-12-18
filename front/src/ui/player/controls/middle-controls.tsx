import SkipNext from "@material-symbols/svg-400/rounded/skip_next-fill.svg";
import SkipPrevious from "@material-symbols/svg-400/rounded/skip_previous-fill.svg";
import { View } from "react-native";
import { usePlayer } from "react-native-omni";
import { IconButton } from "~/primitives";
import { cn } from "~/utils";
import { PlayButton } from "./misc";

export const MiddleControls = ({
	hasPrev,
	hasNext,
	focusPlay = true,
	className,
	...props
}: {
	hasPrev: boolean;
	hasNext: boolean;
	focusPlay?: boolean;
	className?: string;
}) => {
	const player = usePlayer();
	return (
		<View
			className={cn(
				"absolute inset-0 flex-row items-center justify-center",
				className,
			)}
			{...props}
		>
			<IconButton
				icon={SkipPrevious}
				onPress={() => player.playPrev()}
				disabled={!hasPrev}
				className={cn("mx-8 bg-black/40", !hasPrev && "opacity-35")}
				iconClassName="h-10 w-10 fill-slate-200 dark:fill-slate-200"
			/>
			<PlayButton
				className="mx-8 bg-black/40"
				iconClassName="h-14 w-14 fill-slate-200 dark:fill-slate-200"
				hasTVPreferredFocus={focusPlay}
			/>
			<IconButton
				icon={SkipNext}
				onPress={() => player.playNext()}
				disabled={!hasNext}
				className={cn("mx-8 bg-black/40", !hasNext && "opacity-35")}
				iconClassName="h-10 w-10 fill-slate-200 dark:fill-slate-200"
			/>
		</View>
	);
};
