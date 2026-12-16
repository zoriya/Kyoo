import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import ExpandLess from "@material-symbols/svg-400/rounded/keyboard_arrow_up-fill.svg";
import * as RSelect from "@radix-ui/react-select";
import { forwardRef } from "react";
import { Platform } from "react-native";
import { cn } from "~/utils";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { InternalTrigger } from "./menu.web";
import { P } from "./text";

export const Select = ({
	label,
	value,
	onValueChange,
	values,
	getLabel,
}: {
	label: string;
	value: string;
	onValueChange: (v: string) => void;
	values: string[];
	getLabel: (key: string) => string;
}) => {
	return (
		<RSelect.Root value={value} onValueChange={onValueChange}>
			<RSelect.Trigger aria-label={label} asChild>
				<InternalTrigger
					Component={Platform.OS === "web" ? "div" : PressableFeedback}
					className={cn(
						"flex h-10 min-w-45 flex-row items-center justify-between gap-2 overflow-hidden rounded-[10px] pr-3 pl-3.5",
						"bg-slate-500/20 ring-highlight outline-0 hover:bg-slate-500/30 focus-visible:ring-3",
					)}
				>
					<P className="text-sm font-medium text-slate-900 dark:text-slate-100">
						{<RSelect.Value />}
					</P>
					<RSelect.Icon className="flex justify-center">
						<Icon icon={ExpandMore} className="h-5 w-5" />
					</RSelect.Icon>
				</InternalTrigger>
			</RSelect.Trigger>
			<RSelect.Portal>
				<RSelect.Content
					className="z-10 min-w-3xs overflow-auto rounded-2xl border border-outline bg-white py-2 shadow-xl dark:bg-background"
					style={{
						maxHeight:
							"calc(var(--radix-dropdown-menu-content-available-height) * 0.8)",
					}}
				>
					<RSelect.ScrollUpButton className="flex justify-center">
						<Icon icon={ExpandLess} />
					</RSelect.ScrollUpButton>
					<RSelect.Viewport>
						{values.map((x) => (
							<Item key={x} label={getLabel(x)} value={x} />
						))}
					</RSelect.Viewport>
					<RSelect.ScrollDownButton className="flex justify-center">
						<Icon icon={ExpandMore} />
					</RSelect.ScrollDownButton>
				</RSelect.Content>
			</RSelect.Portal>
		</RSelect.Root>
	);
};

const Item = forwardRef<HTMLDivElement, { label: string; value: string }>(
	function Item({ label, value, ...props }, ref) {
		return (
			<RSelect.Item
				ref={ref}
				value={value}
				className={cn(
					"relative flex h-11 items-center pr-6 pl-12 outline-0 select-none",
					"font-sans text-slate-800 dark:text-slate-200",
					"data-highlighted:bg-slate-400/15",
				)}
				{...props}
			>
				<RSelect.ItemText className={cn()}>{label}</RSelect.ItemText>
				<RSelect.ItemIndicator asChild>
					<InternalTrigger
						Component={Icon}
						icon={Check}
						className={cn(
							"absolute left-4 h-5 w-5 items-center justify-center",
						)}
					/>
				</RSelect.ItemIndicator>
			</RSelect.Item>
		);
	},
);
