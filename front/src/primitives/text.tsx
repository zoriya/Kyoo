import { useRecyclingState } from "@legendapp/list/react-native";
import { type ComponentProps, type Ref, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	Text,
	type TextInstance,
	type TextProps,
} from "react-native";
import { cn } from "~/utils";

type StyledTextProps = { ref?: Ref<TextInstance> } & TextProps;

const StyledText = ({
	type,
	className,
	...props
}: { type: "header" | "sub" | null } & StyledTextProps) => {
	return (
		<Text
			className={cn(
				"shrink font-sans text-base text-slate-600 dark:text-slate-400",
				type === "header" && "font-headers text-slate-900 dark:text-slate-200",
				type === "sub" && "text-sm font-light opacity-80",
				className,
			)}
			{...props}
		/>
	);
};

export const H1 = ({ className, ...props }: StyledTextProps) => (
	<StyledText
		type="header"
		role="heading"
		aria-level={1}
		className={cn("text-5xl font-extrabold", className)}
		{...props}
	/>
);
export const H2 = ({ className, ...props }: StyledTextProps) => (
	<StyledText
		type="header"
		role="heading"
		aria-level={2}
		className={cn("text-2xl", className)}
		{...props}
	/>
);
export const H3 = (props: StyledTextProps) => (
	<StyledText type="header" role="heading" aria-level={3} {...props} />
);
export const H4 = (props: StyledTextProps) => (
	<StyledText type="header" role="heading" aria-level={4} {...props} />
);
export const H5 = (props: StyledTextProps) => (
	<StyledText type="header" role="heading" aria-level={5} {...props} />
);
export const H6 = (props: StyledTextProps) => (
	<StyledText type="header" role="heading" aria-level={6} {...props} />
);
export const Heading = (props: StyledTextProps) => (
	<StyledText type="header" role="heading" {...props} />
);
export const P = (props: StyledTextProps) => (
	<StyledText type={null} {...props} />
);
export const SubP = (props: StyledTextProps) => (
	<StyledText type="sub" {...props} />
);

export const LI = ({
	children,
	className,
	...props
}: ComponentProps<typeof P>) => {
	return (
		<P
			role="listitem"
			className={cn("flex items-center", className)}
			{...props}
		>
			<Text className="h-full px-1">{String.fromCharCode(0x2022)}</Text>
			{children}
		</P>
	);
};

const visibleWeb = (node: HTMLElement) => {
	const text = node.firstChild!;
	const bottom = node.getBoundingClientRect().top + node.clientHeight + 1;
	const range = document.createRange();
	let [lo, hi] = [0, text.textContent!.length];
	while (lo < hi) {
		const mid = Math.ceil((lo + hi) / 2);
		range.setStart(text, mid - 1);
		range.setEnd(text, mid);
		if (range.getBoundingClientRect().bottom <= bottom) lo = mid;
		else hi = mid - 1;
	}
	return lo;
};

export const CroppedText = ({
	children,
	numberOfLines,
	labelClassName,
	...props
}: {
	children: string | null;
	numberOfLines: number;
	labelClassName: string;
} & Omit<TextProps, "children">) => {
	const { t } = useTranslation();
	const ref = useRef<HTMLElement>(null);
	const [expanded, setExpanded] = useRecyclingState(false);
	const [visible, setVisible] = useRecyclingState<number | null>(null);
	const text = children ?? "";
	const cropped = !expanded && visible !== null && visible < text.length;

	useLayoutEffect(() => {
		if (Platform.OS === "web" && visible === null && ref.current)
			setVisible(visibleWeb(ref.current));
	});

	if (!text) return null;
	return (
		<P
			ref={ref as never}
			numberOfLines={expanded ? undefined : numberOfLines}
			onTextLayout={(e) => {
				if (visible !== null) return;
				// android pads the last line with "…" & zero width no-break spaces
				const lines = e.nativeEvent.lines.map((x) => x.text).join("");
				setVisible(lines.replace(/…?\uFEFF*$/, "").length);
			}}
			{...props}
		>
			{cropped
				? `${text.slice(0, Math.max(0, visible - t("misc.more").length - 4)).trimEnd()}… `
				: expanded
					? `${text} `
					: text}
			{(expanded || cropped) && (
				<Text
					onPress={(e) => {
						e.preventDefault();
						setExpanded(!expanded);
					}}
					className={cn("font-sans hover:underline", labelClassName)}
				>
					{t(expanded ? "misc.less" : "misc.more")}
				</Text>
			)}
		</P>
	);
};
