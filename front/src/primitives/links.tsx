import { useRouter } from "expo-router";
import type { ComponentProps, ReactNode, Ref } from "react";
import {
	Linking,
	Platform,
	Pressable,
	type PressableProps,
	type ViewInstance,
} from "react-native";
import { useResolveClassNames } from "uniwind";
import { cn } from "~/utils";
import { P } from "./text";

export function useLinkTo({
	href,
	replace = false,
	download,
}: {
	href?: string | null;
	replace?: boolean;
	download?: boolean;
}) {
	const router = useRouter();

	if (!href) {
		return {};
	}

	return {
		// @ts-expect-error href is not known
		href: href,
		download,
		onPress: (e) => {
			if (e?.defaultPrevented || download) return;
			// prevent native navigation via href.
			e?.preventDefault();
			if (href.startsWith("http")) {
				Platform.OS === "web"
					? window.open(href, replace ? "_self" : "_blank")
					: Linking.openURL(href);
			} else {
				replace ? router.replace(href) : router.push(href);
			}
		},
	} satisfies PressableProps;
}

export const A = ({
	children,
	className,
	textClassName,
	...props
}: Omit<ComponentProps<typeof Link>, "children"> & {
	children: ReactNode;
	textClassName?: string;
}) => {
	return (
		<Link
			{...props}
			// the pressable can be wider than the text, highlight the text instead
			android_ripple={undefined}
			className={cn("group outline-0", className)}
		>
			<P
				className={cn(
					"-mx-1 rounded-md px-1 text-accent dark:text-accent",
					"group-highlighted:bg-slate-500/25 group-highlighted:underline",
					textClassName,
				)}
			>
				{children}
			</P>
		</Link>
	);
};

export const PressableFeedback = ({
	children,
	ref,
	hasTVPreferredFocus,
	...props
}: PressableProps & { ref?: Ref<ViewInstance> }) => {
	const { color } = useResolveClassNames("text-slate-400/25");

	return (
		<Pressable
			ref={ref}
			android_ripple={{
				foreground: true,
				color,
			}}
			hasTVPreferredFocus={Platform.isTV && hasTVPreferredFocus}
			{...props}
		>
			{children}
		</Pressable>
	);
};

export const Link = ({
	href,
	replace,
	download,
	children,
	disabled,
	...props
}: {
	href?: string | null;
	replace?: boolean;
	download?: boolean;
	ref?: Ref<ViewInstance>;
} & PressableProps) => {
	const linkProps = useLinkTo({ href, replace, download });
	const isDisabled = disabled ?? (!href && !props?.onPress);

	return (
		<PressableFeedback
			{...linkProps}
			{...props}
			// a disabled pressable ignores long presses too, keep them for the menu.
			// `disabled` must stay undefined or it would override `aria-disabled`.
			aria-disabled={isDisabled}
			disabled={(isDisabled && !props?.onLongPress) || undefined}
			onPress={(e?: any) => {
				props?.onPress?.(e);
				if (!href) return;
				if (e?.defaultPrevented) return;
				else linkProps.onPress?.(e);
			}}
		>
			{children}
		</PressableFeedback>
	);
};
