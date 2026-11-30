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
				"flex-row items-center justify-center overflow-hidden",
				"rounded-4xl border-3 border-accent p-1 px-6 outline-0",
				disabled && "border-slate-600",
				"group highlighted:bg-accent",
				className,
			)}
			{...(props as AsProps)}
		>
			{icon && (
				<Icon
					icon={icon}
					className={cn("mx-2 group-highlighted:fill-slate-200", iconClassName)}
				/>
			)}
			{left}
			{text && (
				<P
					className={cn(
						"text-center group-highlighted:text-slate-200",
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
					className={cn("mx-2 group-highlighted:fill-slate-200", iconClassName)}
				/>
			)}
		</Container>
	);
};
