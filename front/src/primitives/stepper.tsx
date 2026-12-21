import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import { View } from "react-native";
import { cn } from "~/utils";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { P } from "./text";

export const Stepper = ({
	steps,
	current,
	onPress,
	className,
}: {
	steps: string[];
	current: number;
	onPress?: (step: number) => void;
	className?: string;
}) => {
	return (
		<View className={cn("flex-row flex-wrap items-center gap-3", className)}>
			{steps.map((label, i) => (
				<View key={label} className="flex-row items-center gap-3">
					{i > 0 && (
						<View
							className={cn(
								"h-0.5 w-8 rounded-full",
								i <= current ? "bg-accent" : "bg-slate-500/30",
							)}
						/>
					)}
					<PressableFeedback
						onPress={() => onPress?.(i)}
						disabled={!onPress || i >= current}
						className="group flex-row items-center gap-2 rounded-full pr-2 ring-highlight outline-0 focus-visible:ring-3"
					>
						<View
							className={cn(
								"h-7 w-7 items-center justify-center rounded-full",
								i === current && "bg-accent",
								i < current && "bg-accent/20",
								i > current && "border-2 border-slate-500/40",
							)}
						>
							{i < current ? (
								<Icon icon={Check} className="h-4.5 w-4.5 fill-accent" />
							) : (
								<P
									className={cn(
										"text-sm font-bold",
										i === current
											? "text-slate-50 dark:text-slate-50"
											: "text-slate-500 dark:text-slate-400",
									)}
								>
									{i + 1}
								</P>
							)}
						</View>
						<P
							className={cn(
								"text-sm",
								i === current
									? "font-semibold text-slate-900 dark:text-slate-50"
									: "text-slate-500 dark:text-slate-400",
								i < current && onPress && "group-highlighted:text-link!",
							)}
						>
							{label}
						</P>
					</PressableFeedback>
				</View>
			))}
		</View>
	);
};
