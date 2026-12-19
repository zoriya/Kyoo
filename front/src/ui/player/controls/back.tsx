import ArrowBack from "@material-symbols/svg-400/rounded/arrow_back-fill.svg";
import { useRouter } from "expo-router";
import { type ComponentProps, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View, type ViewProps } from "react-native";
import { usePlayerState } from "react-native-omni";
import {
	Avatar,
	IconButton,
	P,
	PressableFeedback,
	tooltip,
} from "~/primitives";
import { cn } from "~/utils";
import { useCaster } from "../cast-session";
import { PlayerTitle } from "./player-title";

export const Back = ({
	showHref,
	meta,
	className,
	...props
}: {
	showHref?: string;
	meta: ComponentProps<typeof PlayerTitle>;
} & ViewProps) => {
	const { t } = useTranslation();
	const router = useRouter();
	const caster = useCaster();

	return (
		<View
			className={cn(
				"flex-row items-center gap-2 px-safe-offset-4 pt-safe-offset-3 tv:px-safe-offset-16 tv:pt-safe-offset-8",
				className,
			)}
			{...props}
		>
			{!Platform.isTV && (
				<IconButton
					icon={ArrowBack}
					as={PressableFeedback}
					onPress={() => {
						if (router.canGoBack()) router.back();
						else if (showHref) router.replace(showHref);
					}}
					className="h-10 w-10 items-center justify-center p-0 highlighted:bg-slate-50/15"
					iconClassName="fill-slate-50 dark:fill-slate-50"
					{...tooltip(t("player.back"))}
				/>
			)}
			{!Platform.isTV && (
				// on phones the title lives here, the bottom is kept for the bar
				<PlayerTitle
					{...meta}
					compact
					className="ml-2 hidden shrink touch:flex"
				/>
			)}
			<View className="ml-auto flex-row items-center gap-4">
				{caster && (
					<View className="flex-row items-center">
						<Avatar
							account={caster}
							placeholder={caster.username}
							alt={caster.username}
							className="h-7 w-7"
						/>
						<P className="ml-2 text-slate-200 dark:text-slate-200">
							{t("player.cast-by", { name: caster.username })}
						</P>
					</View>
				)}
				{Platform.isTV && <Clock />}
			</View>
		</View>
	);
};

const formatTime = (date: Date) =>
	date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

export const Clock = () => {
	const { t } = useTranslation();
	const [now, setNow] = useState(() => new Date());
	const currentTime = usePlayerState("currentTime", 15);
	const duration = usePlayerState("duration");
	const rate = usePlayerState("playbackRate");

	useEffect(() => {
		const interval = setInterval(() => setNow(new Date()), 15_000);
		return () => clearInterval(interval);
	}, []);

	const left =
		duration && Number.isFinite(duration)
			? (duration - currentTime) / (rate || 1)
			: null;

	return (
		<View className="items-end">
			<P className="font-headers text-2xl font-semibold text-slate-50 tabular-nums dark:text-slate-50">
				{formatTime(now)}
			</P>
			{left !== null && (
				<P className="text-sm text-slate-400 dark:text-slate-400">
					{t("player.ends-at", {
						time: formatTime(new Date(now.getTime() + left * 1000)),
					})}
				</P>
			)}
		</View>
	);
};
