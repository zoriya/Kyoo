import AddCircle from "@material-symbols/svg-400/rounded/add_circle.svg";
import ArrowForward from "@material-symbols/svg-400/rounded/arrow_forward.svg";
import LibraryAdd from "@material-symbols/svg-400/rounded/library_add.svg";
import ThumbUp from "@material-symbols/svg-400/rounded/thumb_up.svg";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useDLE, useInfiniteFetch, useMutation } from "~/data";
import type { Season, ShowRequest } from "~/models";
import {
	Button,
	CroppedText,
	H3,
	Icon,
	P,
	PressableFeedback,
	SubP,
	tooltip,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { statusIconColors, statusIcons } from "~/ui/requests";
import { cn, getDisplayDate } from "~/utils";
import { Header } from "./hero";
import { SeasonHeader } from "./season";
import { SeasonMenu } from "./serie-toolbar";

export const NextSeason = ({
	slug,
	season,
	onPress,
}: {
	slug: string;
	season: number;
	onPress: (season: number) => void;
}) => {
	const { t } = useTranslation();
	const { items: seasons } = useInfiniteFetch(SeasonHeader.query(slug));
	const next = seasons[seasons.findIndex((x) => x.seasonNumber === season) + 1];
	if (!next) return null;

	return (
		<View className="mt-2 mb-10 w-full max-w-7xl self-center px-4 md:px-10">
			<PressableFeedback
				onPress={() => onPress(next.seasonNumber)}
				className="flex-row items-center gap-4 rounded-[14px] border border-outline bg-card px-5 py-4.5 outline-0 highlighted:bg-outline"
			>
				<View className="min-w-0 flex-1 gap-0.5">
					<P className="text-xs font-semibold tracking-[.08em] text-accent uppercase dark:text-purple-300">
						{t("show.next")}
					</P>
					<P className="text-[17px] font-semibold text-slate-900 dark:text-white">
						{next.seasonNumber === 0
							? t("show.specials")
							: [t("show.season", { number: next.seasonNumber }), next.name]
									.filter((x) => x)
									.join(" · ")}
					</P>
					<P className="text-[13px] text-slate-500 dark:text-slate-400">
						{t("show.episodeCount", {
							count: next.entriesCount,
						})}
					</P>
				</View>
				<View className="h-11 w-11 items-center justify-center rounded-full bg-accent">
					<Icon
						icon={ArrowForward}
						className="h-5 w-5 fill-white dark:fill-white"
					/>
				</View>
			</PressableFeedback>
		</View>
	);
};

export const SeasonHeading = ({
	slug,
	season,
}: {
	slug: string;
	season: number;
}) => {
	const { t } = useTranslation();
	const { items: seasons } = useInfiniteFetch(SeasonHeader.query(slug));
	const { data: serie } = useDLE(Header.query("serie", slug));
	const data = seasons.find((x) => x.seasonNumber === season);
	if (
		!data ||
		seasons.filter((x) => x.seasonNumber !== 0 && x.entriesCount > 0).length <=
			1
	)
		return null;
	const label =
		data.seasonNumber === 0
			? t("show.specials")
			: t("show.season", { number: data.seasonNumber });

	return (
		<View className="w-full max-w-7xl self-center px-4 max-md:px-2 md:px-10">
			<View className="gap-1.5 px-3 pt-4 pb-2">
				<View className="flex-row items-center gap-2">
					<View className="flex-1 gap-1.5">
						<P className="text-xs font-semibold tracking-wider text-accent uppercase dark:text-purple-300">
							{[data.name && label, getDisplayDate(data)]
								.filter((x) => x)
								.join(" · ")}
						</P>
						<H3 className="text-2xl font-bold text-slate-900 dark:text-white">
							{data.name ?? label}
						</H3>
					</View>
					<SeasonMenu slug={slug} season={season} />
				</View>
				<CroppedText
					numberOfLines={3}
					className="text-sm text-slate-600 dark:text-slate-300"
					labelClassName="font-semibold text-accent dark:text-purple-300"
				>
					{data.description}
				</CroppedText>
				<SeasonRequest
					slug={slug}
					season={data}
					request={serie?.kind === "serie" ? serie.request : undefined}
				/>
			</View>
		</View>
	);
};

const SeasonRequest = ({
	slug,
	season,
	request,
}: {
	slug: string;
	season: Season;
	request: ShowRequest | null | undefined;
}) => {
	const { t } = useTranslation();
	const account = useAccount();
	const req = request?.items.find(
		(x) => x.seasonNumber === season.seasonNumber,
	);

	const { mutate, isPending } = useMutation((method: "POST" | "DELETE") => ({
		method,
		path: ["api", "series", slug, "requests"],
		body: method === "POST" ? { seasons: [season.seasonNumber] } : undefined,
		params:
			method === "DELETE" ? { seasons: [season.seasonNumber] } : undefined,
	}));

	if (
		!account?.claims.permissions.includes("requests.create") ||
		season.seasonNumber === 0 ||
		season.entriesCount === 0 ||
		season.availableCount > 0
	)
		return null;

	return (
		<View className="mt-2 flex-row items-center gap-4 rounded-[14px] border border-outline bg-card px-5 py-4">
			<View className="h-11 w-11 items-center justify-center rounded-full bg-slate-900/10 dark:bg-slate-50/10">
				<Icon
					icon={req ? statusIcons[req.status] : LibraryAdd}
					className={cn("h-6 w-6", req && statusIconColors[req.status])}
				/>
			</View>
			<View className="min-w-0 flex-1 gap-0.5">
				<P className="font-semibold text-slate-900 dark:text-white">
					{!req
						? t("requests.notInLibrary")
						: req.reason
							? `${t(`requests.status.${req.status}`)}: ${req.reason}`
							: t(`requests.status.${req.status}`)}
				</P>
				<SubP>
					{req
						? t("requests.votes", { count: req.votes })
						: t("show.episodeCount", { count: season.entriesCount })}
				</SubP>
			</View>
			{req?.status === "denied" ? null : !req?.mine ? (
				<Button
					icon={req ? ThumbUp : AddCircle}
					text={req ? t("requests.upvote") : t("requests.request")}
					disabled={isPending}
					onPress={() => mutate("POST")}
				/>
			) : (
				<Button
					text={t("requests.cancel")}
					disabled={isPending}
					onPress={() => mutate("DELETE")}
					{...tooltip(t("requests.cancelInfo"))}
				/>
			)}
		</View>
	);
};
