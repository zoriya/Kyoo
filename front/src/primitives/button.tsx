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

export const Button = <AsProps = PressableProps>({
	text,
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
				"rounded-full bg-accent py-2.5 pr-6 pl-4 outline-0",
				// a filter draws the view in its own layer, clipping the ring on android
				"ring-highlight transition-[filter,box-shadow] web:highlighted:brightness-115",
				"focus-visible:ring-3 native:highlighted:bg-accent-highlight native:highlighted:ring-3",
				disabled && "opacity-50",
				className,
			)}
			{...(props as AsProps)}
		>
			{icon && (
				<Icon
					icon={icon}
					className={cn(
						"mr-2 h-5 w-5 fill-white dark:fill-white",
						iconClassName,
					)}
				/>
			)}
			{left}
			{text && (
				<P
					className={cn(
						"text-center text-[15px] font-semibold text-white dark:text-white",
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
					className={cn(
						"ml-2 h-5 w-5 fill-white dark:fill-white",
						iconClassName,
					)}
				/>
			)}
		</Container>
	);
};
