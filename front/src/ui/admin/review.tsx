import Inbox from "@material-symbols/svg-400/rounded/inbox.svg";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { useFetch, useInfiniteDLE, useMutation } from "~/data";
import {
	type KImage,
	type Request,
	type RequestStatus,
	showImages,
} from "~/models";
import { Avatar, Button, Input, Modal, P, Poster, SubP } from "~/primitives";
import { Header } from "~/ui/details/hero";
import { SeasonHeader } from "~/ui/details/season";
import { StatusPill } from "~/ui/requests";
import { SeasonsPicker } from "~/ui/requests/seasons";
import { useSetting } from "~/ui/settings/base";
import { cn, displayRuntime, relativeTime, useQueryState } from "~/utils";

const MovieRequest = ({
	name,
	poster,
	airDate,
	runtime,
	request,
}: {
	name: string;
	poster: KImage | null;
	airDate: Date | null;
	runtime: number | null;
	request: Request | undefined;
}) => {
	const { i18n } = useTranslation();

	return (
		<>
			<View className="flex-row gap-4">
				<Poster src={poster} quality="low" className="w-16 rounded-md" />
				<View className="min-w-0 flex-1">
					<View className="flex-row items-center gap-3">
						<P
							numberOfLines={1}
							className="flex-1 font-semibold text-slate-900 dark:text-slate-100"
						>
							{name}
						</P>
						{request && (
							<StatusPill status={request.status} reason={request.reason} />
						)}
					</View>
					<SubP>
						{[airDate?.getFullYear(), displayRuntime(runtime)]
							.filter((x) => x)
							.join(" · ")}
					</SubP>
				</View>
			</View>
			<View className="mt-3 rounded-xl border border-outline">
				{request?.users?.map((x, i) => (
					<View
						key={x.id}
						className={cn(
							"flex-row items-center gap-3 px-3 py-2.5",
							i > 0 && "border-t border-outline",
						)}
					>
						<Avatar
							src={`/auth/users/${x.id}/logo`}
							placeholder={x.username ?? "?"}
							className="h-8 w-8"
							placeholderClassName="text-sm font-semibold"
						/>
						<P className="flex-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
							{x.username}
						</P>
						<SubP className="text-sm">
							{relativeTime(x.requestedAt, i18n.language)}
						</SubP>
					</View>
				))}
			</View>
		</>
	);
};

export const ReviewModal = ({ kind }: { kind: "movie" | "serie" }) => {
	const { t } = useTranslation();
	const router = useRouter();
	const [slug] = useQueryState("slug", undefined!);
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const data = useFetch(Header.query(kind, slug));
	const { items: seasons } = useInfiniteDLE({
		...SeasonHeader.query(slug),
		enabled: kind === "serie",
	});
	const items = data.kind !== "collection" ? (data.request?.items ?? []) : [];
	const [selected, setSelected] = useState(
		items.filter((x) => x.status === "pending").map((x) => x.seasonNumber!),
	);
	const [reason, setReason] = useState<string | null>(null);
	const requested = selected.filter((x) =>
		items.some((r) => r.seasonNumber === x),
	);
	const count = data.kind === "movie" ? 1 : selected.length;
	const denyCount = data.kind === "movie" ? 1 : requested.length;

	const { mutate, isPending } = useMutation(
		({ status, seasons }: { status?: RequestStatus; seasons?: number[] }) => ({
			method: status ? "PATCH" : "POST",
			path: ["api", `${kind}s`, slug, "requests"],
			body: { seasons, status, reason: (status && reason) || undefined },
			invalidate: { path: ["api", "shows"], nested: true },
		}),
	);
	const decide = async (status: RequestStatus) => {
		if (data.kind === "movie") await mutate({ status });
		else {
			const missing = selected.filter((x) => !requested.includes(x));
			if (status === "approved" && missing.length)
				await mutate({ seasons: missing });
			await mutate({
				status,
				seasons: status === "approved" ? selected : requested,
			});
		}
		router.back();
	};

	return (
		<Modal
			icon={Inbox}
			title={t("requests.reviewShow", { name: data.name })}
			scroll={false}
		>
			<ScrollView contentContainerClassName="gap-2 px-6 pt-2 pb-6">
				{data.kind === "movie" ? (
					<MovieRequest
						name={data.name}
						poster={showImages(data, preferOriginal).poster}
						airDate={data.airDate}
						runtime={data.runtime}
						request={items[0]}
					/>
				) : (
					<SeasonsPicker
						seasons={seasons.filter(
							(x) => x.seasonNumber !== 0 && x.entriesCount > 0,
						)}
						poster={showImages(data, preferOriginal).poster}
						requests={items}
						selectable={seasons
							.filter(
								(x) =>
									x.seasonNumber !== 0 &&
									x.entriesCount > 0 &&
									x.availableCount === 0,
							)
							.map((x) => x.seasonNumber)}
						selected={selected}
						setSelected={setSelected}
						votes
					/>
				)}
			</ScrollView>
			<View className="flex-row flex-wrap items-center gap-3 border-t border-outline px-6 py-4">
				{reason !== null ? (
					<View className="w-full gap-2">
						<P className="text-sm font-semibold text-slate-800 dark:text-slate-200">
							{t("requests.reason")}
						</P>
						<Input
							value={reason}
							onChangeText={setReason}
							multiline
							numberOfLines={2}
							autoFocus
						/>
						<View className="mt-1 flex-row justify-end gap-2">
							<Button
								text={t("player.back")}
								onPress={() => setReason(null)}
								className="h-10 bg-transparent px-5 py-0 highlighted:bg-slate-500/15"
								textClassName="text-slate-700 dark:text-slate-200"
							/>
							<Button
								text={
									data.kind === "serie"
										? t("requests.denySeasons", { count: denyCount })
										: t("requests.deny")
								}
								disabled={isPending}
								onPress={() => decide("denied")}
								className="h-10 bg-red-600 px-5 py-0"
							/>
						</View>
					</View>
				) : (
					<>
						{data.kind === "serie" && (
							<SubP className="text-sm">
								{count
									? t("requests.selected", { count })
									: t("requests.noneSelected")}
							</SubP>
						)}
						<View className="flex-1" />
						<Button
							text={t("requests.deny")}
							disabled={isPending || !denyCount}
							onPress={() => setReason("")}
							className="h-10 border border-outline bg-transparent px-5 py-0 highlighted:bg-slate-500/15"
							textClassName="text-slate-900 dark:text-slate-100"
						/>
						<Button
							text={t("requests.approve")}
							disabled={isPending || !count}
							onPress={() => decide("approved")}
							className="h-10 px-5 py-0"
						/>
					</>
				)}
			</View>
		</Modal>
	);
};
