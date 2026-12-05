import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import Remove from "@material-symbols/svg-400/rounded/remove.svg";
import { View } from "react-native";
import { cn } from "~/utils";
import { Icon } from "./icons";

export const Checkbox = ({
	checked,
	className,
}: {
	checked: boolean | "excluded";
	className?: string;
}) => (
	<View
		className={cn(
			"h-5 w-5 items-center justify-center rounded-md border-2 border-slate-500",
			// native menus highlight items with the accent, invert to stay visible
			"native:group-highlighted:border-slate-200",
			checked === true &&
				"border-accent bg-accent native:group-highlighted:border-slate-50 native:group-highlighted:bg-slate-50",
			checked === "excluded" && "border-orange-600 bg-orange-600",
			className,
		)}
	>
		{checked && (
			<Icon
				icon={checked === "excluded" ? Remove : Check}
				className={cn(
					"h-4 w-4 fill-slate-50 dark:fill-slate-50",
					checked === true &&
						"native:group-highlighted:fill-accent native:dark:group-highlighted:fill-accent",
				)}
			/>
		)}
	</View>
);
