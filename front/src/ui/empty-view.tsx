import type { ComponentProps } from "react";
import { View } from "react-native";
import { Button, H3, Icon, Link, P } from "~/primitives";
import { cn } from "~/utils";

export const EmptyView = ({
	icon,
	title,
	message,
	action,
	secondary,
	className,
}: {
	icon?: ComponentProps<typeof Icon>["icon"];
	title?: string;
	message: string;
	action?: { text: string; href?: string; onPress?: () => void };
	secondary?: { text: string; href?: string; onPress?: () => void };
	className?: string;
}) => {
	return (
		<View
			className={cn(
				"flex-1 items-center justify-center gap-2 px-4 py-20",
				className,
			)}
		>
			{icon && (
				<View className="mb-2 h-16 w-16 items-center justify-center rounded-full bg-slate-500/15">
					<Icon
						icon={icon}
						className="h-7 w-7 fill-accent dark:fill-purple-300"
					/>
				</View>
			)}
			{title && <H3 className="text-center text-2xl font-bold">{title}</H3>}
			<P className="max-w-100 text-center">{message}</P>
			<View className="mt-3 flex-row flex-wrap justify-center gap-2.5">
				{action && (
					<Button
						as={Link}
						href={action.href}
						onPress={action.onPress}
						text={action.text}
						className="px-6"
					/>
				)}
				{secondary && (
					<Button
						as={Link}
						href={secondary.href}
						onPress={secondary.onPress}
						text={secondary.text}
						className="border border-outline bg-transparent px-6 highlighted:bg-slate-500/15"
						textClassName="text-slate-900 dark:text-slate-100"
					/>
				)}
			</View>
		</View>
	);
};
