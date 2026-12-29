import type {
	ComponentProps,
	ComponentType,
	ReactElement,
	ReactNode,
	Ref,
} from "react";
import { type PressableProps, View, type ViewInstance } from "react-native";
import type { Falsy } from "~/utils";
import { cn } from "~/utils";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { P } from "./text";

const variants = {
	primary: {
		container: "bg-accent",
		highlight:
			"web:highlighted:brightness-115 native:highlighted:bg-accent-highlight",
		half: "highlighted:bg-accent-highlight",
		split: "bg-accent-dark highlighted:bg-accent-highlight",
		text: "text-white dark:text-white",
		icon: "fill-white dark:fill-white",
	},
	danger: {
		container: "bg-red-600",
		highlight: "web:highlighted:brightness-115 native:highlighted:bg-red-700",
		half: "highlighted:bg-red-700",
		split: "bg-red-700 highlighted:bg-red-500",
		text: "text-white dark:text-white",
		icon: "fill-white dark:fill-white",
	},
	outline: {
		container: "border border-outline bg-transparent",
		highlight: "highlighted:bg-slate-500/15",
		half: "highlighted:bg-slate-500/15",
		split: "highlighted:bg-slate-500/15",
		text: "text-slate-900 dark:text-slate-100",
		icon: "fill-slate-900 dark:fill-slate-100",
	},
	ghost: {
		container: "bg-transparent",
		highlight: "highlighted:bg-slate-500/20",
		half: "highlighted:bg-slate-500/20",
		split: "highlighted:bg-slate-500/20",
		text: "text-slate-700 dark:text-slate-200",
		icon: "fill-slate-700 dark:fill-slate-200",
	},
	soft: {
		container: "bg-slate-500/15",
		highlight: "highlighted:bg-slate-500/30",
		half: "highlighted:bg-slate-500/30",
		split: "highlighted:bg-slate-500/30",
		text: "text-slate-900 dark:text-slate-100",
		icon: "fill-slate-900 dark:fill-slate-100",
	},
	// on top of an image or a video
	overlay: {
		container: "bg-slate-50/15",
		highlight: "highlighted:bg-slate-50/25",
		half: "highlighted:bg-slate-50/25",
		split: "highlighted:bg-slate-50/25",
		text: "text-slate-50 dark:text-slate-50",
		icon: "fill-slate-50 dark:fill-slate-50",
	},
};

export const Button = <AsProps = PressableProps>({
	text,
	variant = "primary",
	icon,
	ricon,
	left,
	right,
	split,
	disabled,
	as,
	ref,
	children,
	className,
	textClassName,
	iconClassName,
	...props
}: {
	disabled?: boolean | null;
	text?: string;
	variant?: keyof typeof variants;
	icon?: ComponentProps<typeof Icon>["icon"] | Falsy;
	left?: ReactElement | Falsy;
	ricon?: ComponentProps<typeof Icon>["icon"] | Falsy;
	right?: ReactElement | Falsy;
	split?:
		| {
				icon: ComponentProps<typeof Icon>["icon"];
				label: string;
				onPress: () => void;
		  }
		| Falsy;
	children?: ReactNode;
	ref?: Ref<ViewInstance>;
	className?: string;
	textClassName?: string;
	iconClassName?: string;
	as?: ComponentType<AsProps>;
} & AsProps) => {
	const Container = as ?? PressableFeedback;
	const main = (
		<Container
			ref={ref as any}
			disabled={disabled ?? undefined}
			className={cn(
				"group flex-row items-center justify-center overflow-hidden",
				"rounded-full py-2.5 pr-6 pl-4 outline-0",
				"transition-[filter,box-shadow,transform,background-color]",
				split
					? ["min-w-0 shrink grow rounded-r-none", variants[variant].half]
					: [
							variants[variant].container,
							variants[variant].highlight,
							"highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45",
							disabled && "opacity-50",
							className,
						],
			)}
			{...(props as AsProps)}
		>
			{icon && (
				<Icon
					icon={icon}
					className={cn("mr-2 h-5 w-5", variants[variant].icon, iconClassName)}
				/>
			)}
			{left}
			{text && (
				<P
					className={cn(
						"text-center text-[15px] font-semibold",
						variants[variant].text,
						textClassName,
					)}
				>
					{text}
				</P>
			)}
			{children}
			{right}
			{ricon && (
				<Icon
					icon={ricon}
					className={cn("ml-2 h-5 w-5", variants[variant].icon, iconClassName)}
				/>
			)}
		</Container>
	);
	if (!split) return main;

	return (
		<View
			className={cn(
				"flex-row rounded-full",
				"transition-[filter,box-shadow,transform,background-color]",
				variants[variant].container,
				"web:hover:scale-105 web:hover:shadow-lg web:hover:shadow-black/45",
				"web:has-focus-visible:scale-105 web:has-focus-visible:shadow-lg web:has-focus-visible:shadow-black/45",
				disabled && "opacity-50",
				className,
			)}
		>
			{main}
			<PressableFeedback
				onPress={split.onPress}
				disabled={disabled ?? undefined}
				aria-label={split.label}
				className={cn(
					"justify-center rounded-r-full border-l border-white/25 pr-4 pl-3 outline-0",
					"transition-[background-color]",
					variants[variant].split,
				)}
			>
				<Icon
					icon={split.icon}
					className={cn("h-5 w-5", variants[variant].icon)}
				/>
			</PressableFeedback>
		</View>
	);
};
