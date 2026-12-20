import { View } from "react-native";
import { cn } from "~/utils";
import { PressableFeedback } from "./links";

export const Switch = ({
	value,
	setValue,
	label,
}: {
	value: boolean;
	setValue: (value: boolean) => void;
	label: string;
}) => {
	return (
		<PressableFeedback
			role="switch"
			aria-checked={value}
			aria-label={label}
			onPress={() => setValue(!value)}
			className={cn(
				"h-7 w-12 justify-center overflow-hidden rounded-full px-1 outline-0 transition-colors",
				"ring-highlight focus-visible:ring-3 native:highlighted:ring-3",
				value ? "bg-accent" : "bg-slate-500/40",
			)}
		>
			<View
				className={cn(
					"h-5 w-5 rounded-full bg-slate-50 shadow transition-transform duration-150",
					value && "translate-x-5",
				)}
			/>
		</PressableFeedback>
	);
};
