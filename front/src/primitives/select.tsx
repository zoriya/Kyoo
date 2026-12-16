import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import { Button } from "./button";
import { Menu } from "./menu";

export const Select = <Value extends string>({
	value,
	onValueChange,
	values,
	getLabel,
	...props
}: {
	label: string;
	value: Value;
	onValueChange: (v: Value) => void;
	values: Value[];
	getLabel: (key: Value) => string;
	hasTVPreferredFocus?: boolean;
}) => {
	return (
		<Menu
			Trigger={Button}
			text={getLabel(value)}
			ricon={ExpandMore}
			className="h-10 min-w-45 justify-between rounded-[10px] bg-slate-500/20 pr-3 pl-3.5 highlighted:bg-slate-500/30"
			textClassName="text-sm font-medium text-slate-900 dark:text-slate-100"
			{...props}
		>
			{values.map((x) => (
				<Menu.Item
					key={x}
					label={getLabel(x)}
					selected={x === value}
					onSelect={() => onValueChange(x)}
				/>
			))}
		</Menu>
	);
};
