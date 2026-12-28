import AllInclusive from "@material-symbols/svg-400/rounded/all_inclusive.svg";
import CheckCircle from "@material-symbols/svg-400/rounded/check_circle-fill.svg";
import Unchecked from "@material-symbols/svg-400/rounded/radio_button_unchecked.svg";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useFetch, useInfiniteFetch, useMutation } from "~/data";
import { type KImage, type Request, type Season, showImages } from "~/models";
import { Button, Icon, P, Poster, PressableFeedback, SubP } from "~/primitives";
import { Header } from "~/ui/details/hero";
import { SeasonHeader } from "~/ui/details/season";
import { Requesters, StatusPill } from "~/ui/requests";
import { useSetting } from "~/ui/settings/base";
import { cn } from "~/utils";

const Option = ({
	selected,
	disabled,
	onPress,
	children,
}: {
	selected: boolean;
	disabled?: boolean;
	onPress: () => void;
	children: ReactNode;
}) => {
	return (
		<PressableFeedback
			disabled={disabled}
			onPress={onPress}
			className={cn(
				"flex-row items-center gap-3 rounded-xl border border-outline px-3 py-2.5",
				selected && "border-accent bg-accent/10",
				disabled && "opacity-60",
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

export const SeasonsPicker = ({
	seasons,
	poster,
	requests,
	selectable,
	selected,
	setSelected,
	votes,
}: {
	seasons: Season[];
	poster: KImage | null;
	requests: Request[];
	selectable: number[];
	selected: number[];
	setSelected: (selected: number[]) => void;
	votes?: boolean;
}) => {
	const { t } = useTranslation();
	const all = selectable.every((x) => selected.includes(x));

	return (
		<>
			<Option
				selected={all}
				onPress={() =>
					setSelected([
						...selected.filter((x) => !selectable.includes(x)),
						...(all ? [] : selectable),
					])
				}
			>
				<View className="h-15 w-10 items-center justify-center rounded-md bg-card">
					<Icon icon={AllInclusive} />
				</View>
				<View className="flex-1">
					<P className="font-semibold text-slate-900 dark:text-slate-100">
						{t("requests.allSeasons")}
					</P>
					<SubP>{t("requests.seasonCount", { count: selectable.length })}</SubP>
				</View>
			</Option>
			{seasons.map((x) => {
				const req = requests.find((r) => r.seasonNumber === x.seasonNumber);
				return (
					<Option
						key={x.seasonNumber}
						selected={selected.includes(x.seasonNumber)}
						disabled={!selectable.includes(x.seasonNumber)}
						onPress={() =>
							setSelected(
								selected.includes(x.seasonNumber)
									? selected.filter((n) => n !== x.seasonNumber)
									: [...selected, x.seasonNumber],
							)
						}
					>
						<Poster
							src={x.poster ?? poster}
							quality="low"
							className="w-10 rounded-md"
						/>
						<View className="min-w-0 flex-1">
							<P
								numberOfLines={1}
								className="font-semibold text-slate-900 dark:text-slate-100"
							>
								{[t("show.season", { number: x.seasonNumber }), x.name]
									.filter((v) => v)
									.join(": ")}
							</P>
							<SubP numberOfLines={1}>
								{[
									t("show.episodeCount", { count: x.entriesCount }),
									x.startAir?.getFullYear(),
								]
									.filter((v) => v)
									.join(" · ")}
							</SubP>
						</View>
						{votes && req && (
							<View className="flex-row items-center gap-2">
								<Requesters users={req.users ?? []} max={3} />
								<SubP className="w-6 text-sm">{req.votes}</SubP>
							</View>
						)}
						{req ? (
							<StatusPill status={req.status} reason={req.reason} />
						) : x.availableCount > 0 ? (
							<StatusPill status="available" />
						) : null}
					</Option>
				);
			})}
		</>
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
	const denied =
		requests
			?.filter((x) => x.status === "denied")
			.map((x) => x.seasonNumber!) ?? [];
	const selectable = seasons
		.map((x) => x.seasonNumber)
		.filter((x) => !denied.includes(x));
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
			<SeasonsPicker
				seasons={seasons}
				poster={showImages(data, preferOriginal).poster}
				requests={requests ?? []}
				selectable={selectable}
				selected={selected}
				setSelected={setSelected}
			/>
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
