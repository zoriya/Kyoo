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
import { Button, Icon, Link, P, SubP } from "~/primitives";
import { useAccount } from "~/providers/account-context";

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

export const statusColors: Record<RequestStatus, string> = {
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
