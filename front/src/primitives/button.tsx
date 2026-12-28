import type {
	ComponentProps,
	ComponentType,
	ReactElement,
	ReactNode,
	Ref,
} from "react";
import type { PressableProps, ViewInstance } from "react-native";
import type { Falsy } from "~/utils";
import { cn } from "~/utils";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { P } from "./text";

const variants = {
	primary: {
		container:
			"bg-accent web:highlighted:brightness-115 native:highlighted:bg-accent-highlight",
		text: "text-white dark:text-white",
		icon: "fill-white dark:fill-white",
	},
	danger: {
		container:
			"bg-red-600 web:highlighted:brightness-115 native:highlighted:bg-red-700",
		text: "text-white dark:text-white",
		icon: "fill-white dark:fill-white",
	},
	outline: {
		container:
			"border border-outline bg-transparent highlighted:bg-slate-500/15",
		text: "text-slate-900 dark:text-slate-100",
		icon: "fill-slate-900 dark:fill-slate-100",
	},
	ghost: {
		container: "bg-transparent highlighted:bg-slate-500/20",
		text: "text-slate-700 dark:text-slate-200",
		icon: "fill-slate-700 dark:fill-slate-200",
	},
	soft: {
		container: "bg-slate-500/15 highlighted:bg-slate-500/30",
		text: "text-slate-900 dark:text-slate-100",
		icon: "fill-slate-900 dark:fill-slate-100",
	},
	// on top of an image or a video
	overlay: {
		container: "bg-slate-50/15 highlighted:bg-slate-50/25",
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
	children?: ReactNode;
	ref?: Ref<ViewInstance>;
	className?: string;
	textClassName?: string;
	iconClassName?: string;
	as?: ComponentType<AsProps>;
} & AsProps) => {
	const Container = as ?? PressableFeedback;
	return (
		<Container
			ref={ref as any}
			disabled={disabled ?? undefined}
			className={cn(
				"group flex-row items-center justify-center overflow-hidden",
				"rounded-full py-2.5 pr-6 pl-4 outline-0",
				"transition-[filter,box-shadow,transform,background-color]",
				"highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45",
				variants[variant].container,
				disabled && "opacity-50",
				className,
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
};
