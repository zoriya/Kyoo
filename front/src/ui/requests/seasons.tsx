import AllInclusive from "@material-symbols/svg-400/rounded/all_inclusive.svg";
import CheckCircle from "@material-symbols/svg-400/rounded/check_circle-fill.svg";
import Unchecked from "@material-symbols/svg-400/rounded/radio_button_unchecked.svg";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useFetch, useInfiniteFetch, useMutation } from "~/data";
import { showImages } from "~/models";
import { Button, Icon, P, Poster, PressableFeedback, SubP } from "~/primitives";
import { cn } from "~/utils";
import { Header } from "../details/hero";
import { SeasonHeader } from "../details/season";
import { useSetting } from "../settings/base";
import { statusColors } from ".";

const Option = ({
	selected,
	onPress,
	children,
}: {
	selected: boolean;
	onPress: () => void;
	children: ReactNode;
}) => {
	return (
		<PressableFeedback
			onPress={onPress}
			className={cn(
				"flex-row items-center gap-3 rounded-xl border border-outline px-3 py-2.5",
				selected && "border-accent bg-accent/10",
			)}
		>
			{children}
			<Icon
				icon={selected ? CheckCircle : Unchecked}
				className={cn("h-6 w-6", selected && "fill-accent dark:fill-accent")}
			/>
		</PressableFeedback>
	);
};

export const PickSeasons = ({
	slug,
	onDone,
}: {
	slug: string;
	onDone: () => void;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const { items } = useInfiniteFetch(SeasonHeader.query(slug));
	const data = useFetch(Header.query("serie", slug));
	const seasons = items.filter(
		(x) => x.seasonNumber !== 0 && x.entriesCount > 0 && x.availableCount === 0,
	);
	const requests = data.kind === "serie" ? data.request?.items : undefined;
	const mine =
		requests?.filter((x) => x.mine).map((x) => x.seasonNumber!) ?? [];
	const [selected, setSelected] = useState(mine);
	const added = selected.filter((x) => !mine.includes(x));
	const removed = mine.filter((x) => !selected.includes(x));

	const { mutate, isPending } = useMutation(
		({
			method,
			seasons,
		}: {
			method: "POST" | "DELETE";
			seasons: number[];
		}) => ({
			method,
			path: ["api", "series", slug, "requests"],
			body: method === "POST" ? { seasons } : undefined,
			params: method === "DELETE" ? { seasons } : undefined,
			invalidate: { path: ["api", "series", slug], nested: true },
		}),
	);

	return (
		<View className="gap-2 px-6 pb-6">
			<Option
				selected={seasons.every((x) => selected.includes(x.seasonNumber))}
				onPress={() =>
					setSelected(
						seasons.every((x) => selected.includes(x.seasonNumber))
							? []
							: seasons.map((x) => x.seasonNumber),
					)
				}
			>
				<View className="h-15 w-10 items-center justify-center rounded-md bg-card">
					<Icon icon={AllInclusive} />
				</View>
				<View className="flex-1 gap-1">
					<P className="font-semibold">{t("requests.allSeasons")}</P>
					<SubP>{t("requests.seasonCount", { count: seasons.length })}</SubP>
				</View>
			</Option>
			{seasons.map((x) => {
				const req = requests?.find((r) => r.seasonNumber === x.seasonNumber);
				return (
					<Option
						key={x.seasonNumber}
						selected={selected.includes(x.seasonNumber)}
						onPress={() =>
							setSelected(
								selected.includes(x.seasonNumber)
									? selected.filter((n) => n !== x.seasonNumber)
									: [...selected, x.seasonNumber],
							)
						}
					>
						<Poster
							src={x.poster ?? showImages(data, preferOriginal).poster}
							quality="low"
							className="w-10 rounded-md"
						/>
						<View className="flex-1 gap-1">
							<P className="font-semibold">
								{[t("show.season", { number: x.seasonNumber }), x.name]
									.filter((v) => v)
									.join(": ")}
							</P>
							<SubP>
								{[
									t("show.episodeCount", { count: x.entriesCount }),
									x.startAir?.getFullYear(),
								]
									.filter((v) => v)
									.join(" · ")}
							</SubP>
						</View>
						{req && (
							<P
								className={cn(
									"rounded-full px-2.5 py-0.5 text-xs font-medium",
									statusColors[req.status],
								)}
							>
								{t(`requests.status.${req.status}`)}
							</P>
						)}
					</Option>
				);
			})}
			<Button
				text={mine.length ? t("requests.update") : t("requests.request")}
				disabled={isPending || (!added.length && !removed.length)}
				onPress={async () => {
					if (added.length) await mutate({ method: "POST", seasons: added });
					if (removed.length)
						await mutate({ method: "DELETE", seasons: removed });
					onDone();
				}}
				className="mt-2 self-end"
			/>
		</View>
	);
};
