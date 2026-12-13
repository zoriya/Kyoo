import type { ReactNode } from "react";
import { type PressableProps, View } from "react-native";
import { cn } from "~/utils";
import { PressableFeedback } from "./links";
import { P } from "./text";

export const Radio = ({
	label,
	selected,
	onSelect,
	className,
	children,
	...props
}: {
	label?: string;
	selected: boolean;
	onSelect: () => void;
	className?: string;
	children?: ReactNode;
} & Omit<PressableProps, "children">) => (
	<PressableFeedback
		role="radio"
		aria-checked={selected}
		onPress={onSelect}
		className={cn(
			"h-13 flex-row items-center gap-4 px-6 outline-0 highlighted:bg-slate-400/15",
			className,
		)}
		{...props}
	>
		<View
			className={cn(
				"h-5 w-5 items-center justify-center rounded-full border-2 border-slate-500",
				selected && "border-accent dark:border-purple-300",
			)}
		>
			{selected && (
				<View className="h-2.5 w-2.5 rounded-full bg-accent dark:bg-purple-300" />
			)}
		</View>
		{label && <P className="text-slate-800 dark:text-slate-200">{label}</P>}
		{children}
	</PressableFeedback>
);
