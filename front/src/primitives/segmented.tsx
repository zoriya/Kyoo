import type { ComponentProps } from "react";
import { View } from "react-native";
import { cn } from "~/utils";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { P } from "./text";

export const Segmented = <T extends string | number>({
	options,
	value,
	setValue,
	outline,
	stretch = outline,
	className,
}: {
	options: {
		label: string;
		value: T;
		icon?: ComponentProps<typeof Icon>["icon"];
	}[];
	value: T;
	setValue: (value: T) => void;
	// a bordered bar sharing the whole width, for menus
	outline?: boolean;
	// share the whole width between the options
	stretch?: boolean;
	className?: string;
}) => {
	return (
		<View
			role="radiogroup"
			className={cn(
				"flex-row rounded-full",
				stretch ? "self-stretch" : "self-start",
				outline
					? "overflow-hidden border border-outline"
					: "gap-0.5 bg-card p-1",
				className,
			)}
		>
			{options.map((x, i) => (
				<PressableFeedback
					key={x.value}
					role="radio"
					aria-checked={x.value === value}
					onPress={() => setValue(x.value)}
					className={cn(
						"group flex-row items-center overflow-hidden outline-0 transition-colors",
						stretch && "flex-1 justify-center",
						outline
							? cn(
									"h-11 highlighted:bg-slate-400/15 tv:highlighted:bg-slate-400/30",
									i > 0 && "border-l border-outline",
									x.value === value &&
										"bg-selected highlighted:bg-selected-highlight",
								)
							: cn(
									"h-8 rounded-full px-3.5",
									"ring-highlight focus-visible:ring-3 tv:highlighted:bg-slate-50 not-tv:native:highlighted:ring-3",
									x.value === value
										? "bg-accent not-tv:highlighted:bg-accent-highlight"
										: "not-tv:highlighted:bg-slate-500/15",
								),
					)}
				>
					{x.icon && (
						<Icon
							icon={x.icon}
							className={cn(
								"mr-1.5 h-4.5 w-4.5",
								outline
									? x.value === value && "fill-accent dark:fill-purple-200"
									: x.value === value
										? "fill-slate-50 dark:fill-slate-50"
										: "fill-slate-600 dark:fill-slate-300",
							)}
						/>
					)}
					<P
						numberOfLines={1}
						className={cn(
							"text-[13.5px] font-medium",
							outline
								? x.value === value && "text-accent dark:text-purple-200"
								: cn(
										x.value === value
											? "text-slate-50 dark:text-slate-50"
											: "text-slate-600 dark:text-slate-300 group-highlighted:text-slate-900 dark:group-highlighted:text-slate-50",
										"tv:group-highlighted:text-slate-900! tv:dark:group-highlighted:text-slate-900!",
									),
						)}
					>
						{x.label}
					</P>
				</PressableFeedback>
			))}
		</View>
	);
};
