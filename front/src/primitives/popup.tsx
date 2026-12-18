import Close from "@material-symbols/svg-400/rounded/close.svg";
import { usePathname } from "expo-router";
import { type ReactNode, useEffect, useRef } from "react";
import {
	KeyboardAvoidingView,
	Pressable,
	ScrollView,
	View,
} from "react-native";
import { Portal } from "react-native-teleport";
import { cn } from "~/utils";
import { FocusTrap } from "./focus";
import { Icon, IconButton, type Icon as IconType } from "./icons";
import { Heading } from "./text";

export const Overlay = ({
	icon,
	title,
	close,
	children,
	scroll = true,
	className,
	containerClassName,
	...props
}: {
	icon?: IconType;
	title: string;
	close?: () => void;
	children: ReactNode;
	scroll?: boolean;
	className?: string;
	containerClassName?: string;
}) => {
	return (
		<FocusTrap onBack={close} title={title} className="absolute inset-0">
			<KeyboardAvoidingView behavior="padding" className="flex-1">
				<Pressable
					className="flex-1 cursor-default! items-center justify-center bg-black/60 max-md:px-4"
					onPress={close}
					tabIndex={-1}
					focusable={false}
				>
					<Pressable
						className={cn(
							"w-full max-w-3xl rounded-2xl border border-outline bg-background shadow-2xl shadow-black/40",
							"max-h-[90%] cursor-default! overflow-hidden",
							containerClassName,
						)}
						onPress={(e) => e.preventDefault()}
						tabIndex={-1}
						focusable={false}
					>
						<View className="flex-row items-center gap-3 px-6 pt-6 pr-16 pb-2">
							{icon && (
								<Icon
									icon={icon}
									className="h-5 w-5 fill-link dark:fill-link"
								/>
							)}
							<Heading numberOfLines={1} className="shrink text-lg font-bold">
								{title}
							</Heading>
						</View>
						{scroll ? (
							<ScrollView
								className={cn(
									"px-6 pt-2 pb-6 native:max-h-[85vh] native:shrink",
									className,
								)}
								{...props}
							>
								{children}
							</ScrollView>
						) : (
							<View
								className={cn("web:flex-1 native:shrink", className)}
								{...props}
							>
								{children}
							</View>
						)}
						{/* last in the tree so a remote only lands here when nothing above takes the focus */}
						{close && (
							<IconButton
								icon={Close}
								onPress={close}
								className="absolute top-4 right-4"
							/>
						)}
					</Pressable>
				</Pressable>
			</KeyboardAvoidingView>
		</FocusTrap>
	);
};

export const Popup = ({
	icon,
	title,
	close,
	children,
	scroll,
	...props
}: {
	icon?: IconType;
	title: string;
	close?: () => void;
	children: ReactNode;
	scroll?: boolean;
	className?: string;
	containerClassName?: string;
}) => {
	const pathname = usePathname();
	const prevPathname = useRef(pathname);

	useEffect(() => {
		if (prevPathname.current !== pathname) {
			prevPathname.current = pathname;
			close?.();
		}
	}, [pathname, close]);

	return (
		<Portal hostName="root" style={{ pointerEvents: "auto" }}>
			<Overlay
				icon={icon}
				title={title}
				close={close}
				scroll={scroll}
				{...props}
			>
				{children}
			</Overlay>
		</Portal>
	);
};
