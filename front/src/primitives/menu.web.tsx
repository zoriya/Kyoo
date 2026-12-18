import Dot from "@material-symbols/svg-400/rounded/fiber_manual_record-fill.svg";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
	type ComponentType,
	forwardRef,
	type ReactElement,
	type ReactNode,
	useState,
} from "react";
import type { GestureResponderEvent, PressableProps } from "react-native";
import type { SvgProps } from "react-native-svg";
import { cn } from "~/utils";
import { HRP } from "./divider";
import { Icon } from "./icons";
import { useLinkTo } from "./links";
import { P } from "./text";

// radix's arrow is a `0,0 30,0 15,10` triangle (sides of 18.03) scaled to 16x8.
// it's moved 1px over the content so its fill hides the content's top border, and
// only its sides are stroked, minus their last px (2.25 units) that would poke
// under that border.
export const arrowProps = {
	width: 16,
	height: 8,
	className:
		"-translate-y-px overflow-visible fill-white stroke-outline dark:fill-background",
	style: { strokeDasharray: "0 32.25 31.56 2.25" },
};

export const InternalTrigger = forwardRef<unknown, any>(function _Triger(
	{ Component, ComponentProps, onPress, ...props },
	ref,
) {
	return (
		<Component
			ref={ref}
			{...ComponentProps}
			{...props}
			onClickCapture={props.onPointerDown}
			// dom elements only know clicks
			{...(typeof Component === "string"
				? { onClick: onPress ?? props.onClick }
				: { onPress: onPress ?? props.onClick })}
		/>
	);
});

const Menu = <AsProps extends { onPress: PressableProps["onPress"] }>({
	Trigger,
	onMenuOpen,
	onMenuClose,
	children,
	isOpen,
	setOpen,
	title,
	...props
}: {
	Trigger: ComponentType<AsProps>;
	title?: string;
	children: ReactNode | ReactNode[] | null | (() => ReactNode);
	onMenuOpen?: () => void;
	onMenuClose?: () => void;
	isOpen?: boolean;
	setOpen?: (v: boolean) => void;
} & Omit<AsProps, "onPress">) => {
	const controlled = isOpen !== undefined;
	const [innerOpen, setInnerOpen] = useState(false);
	const open = controlled ? isOpen : innerOpen;

	const setOpenState = (v: boolean) => {
		if (controlled) setOpen?.(v);
		else setInnerOpen(v);
	};

	// radix is heavy on setup, it mounts a `Root` (even closed) + setup events
	// lazy loading it is a real perf gain
	const [mounted, setMounted] = useState(!!open);
	if (open && !mounted) setMounted(true);
	if (!mounted) {
		return (
			<InternalTrigger
				Component={Trigger}
				{...props}
				onPress={(e: GestureResponderEvent) => {
					e.preventDefault();
					e.stopPropagation();
					setOpenState(true);
					onMenuOpen?.call(null);
				}}
			/>
		);
	}

	return (
		<DropdownMenu.Root
			modal
			open={open}
			onOpenChange={(newOpen) => {
				setOpenState(newOpen);
				if (newOpen) onMenuOpen?.call(null);
				else onMenuClose?.call(null);
			}}
		>
			<DropdownMenu.Trigger asChild>
				<InternalTrigger Component={Trigger} {...props} />
			</DropdownMenu.Trigger>
			<DropdownMenu.Portal>
				<DropdownMenu.Content
					sideOffset={8}
					onFocusOutside={(e) => e.stopImmediatePropagation()}
					className="z-10 min-w-2xs rounded-2xl border border-outline bg-white shadow-xl dark:bg-background"
				>
					<div
						className="overflow-y-auto py-2"
						style={{
							maxHeight:
								"calc(var(--radix-dropdown-menu-content-available-height) * 0.8)",
						}}
					>
						{title && (
							<P className="mx-6 mt-2 mb-2 font-headers text-lg font-semibold text-slate-900 dark:text-slate-100">
								{title}
							</P>
						)}
						{typeof children === "function" ? children() : children}
					</div>
					<DropdownMenu.Arrow {...arrowProps} />
				</DropdownMenu.Content>
			</DropdownMenu.Portal>
		</DropdownMenu.Root>
	);
};

const MenuItem = forwardRef<
	HTMLDivElement,
	{
		label: string;
		icon?: ComponentType<SvgProps>;
		left?: ReactElement;
		disabled?: boolean;
		selected?: boolean;
		closeOnSelect?: boolean;
		// only used on tv
		preferFocus?: boolean;
		className?: string;
	} & (
		| { onSelect: () => void; href?: undefined; download?: undefined }
		| { href: string; download?: boolean; onSelect?: undefined }
	)
>(function MenuItem(
	{
		label,
		icon,
		left,
		selected,
		onSelect,
		href,
		download,
		disabled,
		closeOnSelect = true,
		preferFocus: _,
		className,
		...props
	},
	ref,
) {
	const icn = (icon || selected) && (
		<Icon
			icon={icon ?? Dot}
			className={cn(
				disabled && "fill-slate-600 dark:fill-slate-600",
				// the dot is smaller than an icon, center it in the same slot
				!icon && "mx-2 h-2 w-2",
			)}
		/>
	);

	let content = (
		<>
			{left && left}
			{!left && icn}
			<P
				className={cn(
					"flex-1 text-slate-800 dark:text-slate-200",
					// keep labels aligned with the ones that have an icon (size-6 + gap-4)
					!(icon || selected || left) && "pl-10",
					disabled && "text-slate-600",
				)}
			>
				{label}
			</P>
			{left && icn}
		</>
	);

	let { onPress, ...linkProps } = useLinkTo({ href });

	if (href && download) {
		content = (
			<a
				href={href}
				download
				className="flex flex-1 flex-row items-center gap-4"
			>
				{content}
			</a>
		);
		onPress = undefined;
		linkProps = {};
	}

	return (
		<DropdownMenu.Item
			ref={ref}
			{...linkProps}
			onSelect={(e) => {
				if (!closeOnSelect) e.preventDefault();
				onSelect?.();
				onPress?.(undefined!);
			}}
			disabled={disabled}
			className={cn(
				"group flex h-11 flex-row items-center gap-4 px-6 outline-0 data-highlighted:bg-slate-400/15",
				className,
			)}
			{...props}
		>
			{content}
		</DropdownMenu.Item>
	);
});
Menu.Item = MenuItem;

const Sub = <AsProps,>({
	children,
	disabled,
	...props
}: {
	label: string;
	selected?: boolean;
	left?: ReactElement;
	disabled?: boolean;
	icon?: ComponentType<SvgProps>;
	children: ReactNode | ReactNode[] | null | (() => ReactNode);
} & AsProps) => {
	return (
		<DropdownMenu.Sub>
			<DropdownMenu.SubTrigger asChild disabled={disabled}>
				<MenuItem
					disabled={disabled}
					{...props}
					onSelect={(e?: any) => e.preventDefault()}
				/>
			</DropdownMenu.SubTrigger>
			<DropdownMenu.Portal>
				<DropdownMenu.SubContent
					onFocusOutside={(e) => e.stopImmediatePropagation()}
					className="z-10 min-w-2xs rounded-2xl border border-outline bg-white shadow-xl dark:bg-background"
				>
					{/* scroll in a child, the content's overflow would clip the arrow */}
					<div
						className="overflow-y-auto py-2"
						style={{
							maxHeight:
								"calc(var(--radix-dropdown-menu-content-available-height) * 0.8)",
						}}
					>
						{typeof children === "function" ? children() : children}
					</div>
					<DropdownMenu.Arrow {...arrowProps} />
				</DropdownMenu.SubContent>
			</DropdownMenu.Portal>
		</DropdownMenu.Sub>
	);
};
Menu.Sub = Sub;

Menu.Hidden = ({
	label,
	children,
}: {
	label: string;
	children?: ReactNode;
}) => (
	<>
		<HRP text={label} />
		{children}
	</>
);

// the dropdown already sits next to the item it was opened from
Menu.Header = (_: { title: string; image?: ReactNode; children?: ReactNode }) =>
	null;

export { Menu };
