import AddCircle from "@material-symbols/svg-400/rounded/add_circle.svg";
import Cancel from "@material-symbols/svg-400/rounded/cancel.svg";
import CheckCircle from "@material-symbols/svg-400/rounded/check_circle.svg";
import DownloadDone from "@material-symbols/svg-400/rounded/download_done.svg";
import ErrorIcon from "@material-symbols/svg-400/rounded/error.svg";
import Hourglass from "@material-symbols/svg-400/rounded/hourglass_top.svg";
import TravelExplore from "@material-symbols/svg-400/rounded/travel_explore.svg";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { RequestStatus } from "~/models";
import { Avatar, Button, Icon, Link, P, SubP, tooltip } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { cn } from "~/utils";

export const statusIcons: Record<
	RequestStatus,
	ComponentProps<typeof Icon>["icon"]
> = {
	pending: Hourglass,
	approved: CheckCircle,
	denied: Cancel,
	failed: ErrorIcon,
	available: DownloadDone,
};

const statusColors: Record<RequestStatus, string> = {
	pending: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
	approved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
	available: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
	denied: "bg-red-500/15 text-red-700 dark:text-red-300",
	failed: "bg-red-500/15 text-red-700 dark:text-red-300",
};

export const statusIconColors: Record<RequestStatus, string> = {
	pending: "fill-amber-500 dark:fill-amber-500",
	approved: "fill-emerald-500 dark:fill-emerald-500",
	available: "fill-emerald-500 dark:fill-emerald-500",
	denied: "fill-red-500 dark:fill-red-500",
	failed: "fill-red-500 dark:fill-red-500",
};

export const Requesters = ({
	users,
	max = 4,
}: {
	users: { id: string; username: string | null }[];
	max?: number;
}) => {
	return (
		<View className="flex-row items-center">
			{users.slice(0, max).map((x, i) => (
				<Avatar
					key={x.id}
					src={`/auth/users/${x.id}/logo`}
					placeholder={x.username ?? "?"}
					className={cn("h-7 w-7 border-2 border-card", i > 0 && "-ml-2")}
					placeholderClassName="text-xs font-semibold"
					{...tooltip(x.username ?? "?")}
				/>
			))}
			{users.length > max && (
				<View className="-ml-2 h-7 min-w-7 items-center justify-center rounded-full border-2 border-card bg-slate-500/30 px-1.5">
					<P className="text-[11px] font-semibold">+{users.length - max}</P>
				</View>
			)}
		</View>
	);
};

export const StatusPill = ({
	status,
	reason,
}: {
	status: RequestStatus;
	reason?: string | null;
}) => {
	const { t } = useTranslation();
	return (
		<P
			className={cn(
				"shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
				statusColors[status],
			)}
			{...(reason && tooltip(reason))}
		>
			{t(`requests.status.${status}`)}
		</P>
	);
};

export const RequestSearch = ({ query }: { query: string }) => {
	const { t } = useTranslation();
	const account = useAccount();
	if (!query || !account?.claims.permissions.includes("requests.create"))
		return null;

	return (
		<View className="mx-4 mt-8 gap-5 rounded-2xl border border-outline bg-card p-6 sm:flex-row sm:items-center">
			<View className="h-12 w-12 items-center justify-center rounded-full bg-accent/15">
				<Icon
					icon={TravelExplore}
					className="h-6.5 w-6.5 fill-accent dark:fill-purple-300"
				/>
			</View>
			<View className="min-w-0 flex-1 gap-0.5">
				<P className="text-lg font-bold text-slate-900 dark:text-slate-100">
					{t("requests.notInLibraryTitle")}
				</P>
				<SubP>{t("requests.searchInfo")}</SubP>
			</View>
			<Button
				as={Link}
				href={`/request?q=${encodeURIComponent(query)}`}
				text={t("requests.search")}
				icon={AddCircle}
			/>
		</View>
	);
};
