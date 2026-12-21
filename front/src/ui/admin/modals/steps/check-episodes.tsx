import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import LibraryAdd from "@material-symbols/svg-400/rounded/library_add-fill.svg";
import VideoLibrary from "@material-symbols/svg-400/rounded/video_library-fill.svg";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	type GestureResponderEvent,
	Platform,
	TextInput as RNTextInput,
	useWindowDimensions,
	View,
} from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import {
	InfiniteView,
	type QueryIdentifier,
	useInfiniteDLE,
	useMutation,
} from "~/data";
import { Entry, type Show, Video } from "~/models";
import {
	Button,
	Checkbox,
	ComboBox,
	Icon,
	P,
	Poster,
	PressableFeedback,
	rem,
	Skeleton,
	SubP,
} from "~/primitives";
import { cn, getDisplayDate } from "~/utils";
import { EmptyView } from "../../../empty-view";
import { useImportShow } from "./import-show";
import { type PickedShow, toImage } from "./pick-show";
import { LinkStepper } from "./stepper";

// season null = absolute numbering, season 0 = specials, slug = a movie entry of the serie
export type EpisodeGuess = {
	season: number | null;
	episode: number | null;
	slug?: string;
	name?: string | null;
};

export const toGuess = (x: Entry): EpisodeGuess => {
	if (x.kind === "special") return { season: 0, episode: x.number };
	if (x.kind === "episode")
		return { season: x.seasonNumber, episode: x.episodeNumber };
	return { season: null, episode: null, slug: x.slug, name: x.name };
};

export const CheckEpisodesStep = ({
	show,
	setShow,
	videos: initialVideos,
	isLoading,
	current,
	onLinked,
}: {
	show: PickedShow;
	setShow: (show: Show | null) => void;
	videos: { id: string; path?: string; episodes: EpisodeGuess[] }[];
	isLoading?: boolean;
	current?: Show;
	onLinked?: (show: Show) => Promise<void>;
}) => {
	const { t } = useTranslation();
	const { height } = useWindowDimensions();
	const router = useRouter();
	const { importing, error: importError } = useImportShow(show, setShow);
	const [edited, setEdited] = useState<
		Record<string, (typeof initialVideos)[number]>
	>({});
	const movie: EpisodeGuess[] | null = show.kind.endsWith("movie")
		? [{ season: null, episode: null, slug: show.slug }]
		: null;
	const videos = Object.values({
		...Object.fromEntries(
			initialVideos.map((x) => [x.id, movie ? { ...x, episodes: movie } : x]),
		),
		...edited,
	});
	const { selected, toggleAll, select } = useSelection(videos.map((x) => x.id));
	const { exists, resolve } = useEpisodeCheck(
		show.kind === "serie" ? show.slug : undefined,
	);
	const unlinked = videos.filter((x) => !x.episodes.length).length;
	const invalid = videos.filter((x) =>
		x.episodes.some((ep) => exists(ep) === false),
	).length;

	const link = useMutation((show: Show) => ({
		method: "PUT",
		path: ["api", "videos", "link"],
		body: videos.map((x) => ({
			id: x.id,
			for:
				show.kind === "serie"
					? x.episodes.map((ep) =>
							ep.slug
								? { slug: ep.slug }
								: ep.season === null
									? { serie: show.slug, order: ep.episode }
									: ep.season === 0
										? { serie: show.slug, special: ep.episode }
										: {
												serie: show.slug,
												season: ep.season,
												episode: ep.episode,
											},
						)
					: x.episodes.length
						? [{ movie: show.slug }]
						: [],
		})),
	}));
	const [failed, setFailed] = useState<string | null>(null);

	return (
		<>
			<View className="web:min-h-0 web:flex-1 native:shrink">
				<InfiniteView
					source={{
						items: isLoading && !videos.length ? undefined : videos,
						fetchNextPage: () => {},
						hasNextPage: false,
						isFetching: !!isLoading,
						refetch: () => {},
						isRefetching: false,
					}}
					style={
						Platform.OS === "web" ? undefined : { maxHeight: height * 0.7 }
					}
					Header={
						<View>
							<LinkStepper
								step={1}
								files={show.kind.endsWith("movie")}
								onBack={() => setShow(null)}
							/>
							<View className="mx-6 mb-3 flex-row items-center gap-3.5 rounded-xl bg-card p-3">
								<Poster
									src={toImage(show.poster)}
									quality="low"
									className="w-11 rounded-md"
								/>
								<View className="min-w-0 flex-1 gap-0.5">
									<P
										numberOfLines={1}
										className="font-semibold text-slate-900 dark:text-slate-50"
									>
										{show.name}
									</P>
									<SubP className="text-[12.5px]">{getDisplayDate(show)}</SubP>
								</View>
							</View>
							{!show.kind.endsWith("movie") ? (
								<>
									<ShiftBar
										videos={videos}
										selected={selected}
										toggleAll={toggleAll}
										onChange={(changes) =>
											setEdited((e) => ({
												...e,
												...Object.fromEntries(changes.map((x) => [x.id, x])),
											}))
										}
										className="mx-6 mb-1"
									/>
									<SubP className="mx-6 mb-1 text-xs">
										{t("admin.unmatched.absolute-hint")}
									</SubP>
								</>
							) : (
								<SubP className="mx-6 mb-1 text-xs font-semibold tracking-widest uppercase">
									{t("admin.unmatched.files", { count: videos.length })}
								</SubP>
							)}
						</View>
					}
					layout={{ layout: "vertical", numColumns: 1, size: rem(14), gap: 0 }}
					extraData={[videos, selected, exists]}
					Render={({ item, index }) => (
						<FileRow
							path={item.path}
							episodes={item.episodes}
							setEpisodes={(episodes) =>
								setEdited((e) => ({ ...e, [item.id]: { ...item, episodes } }))
							}
							files={show.kind.endsWith("movie")}
							serie={show.kind === "serie" ? show.slug : undefined}
							selected={
								movie ? item.episodes.length > 0 : selected.includes(item.id)
							}
							onSelect={(e) =>
								movie
									? setEdited((x) => ({
											...x,
											[item.id]: {
												...item,
												episodes: item.episodes.length ? [] : movie,
											},
										}))
									: select(index, e)
							}
							exists={exists}
							resolve={resolve}
						/>
					)}
					Loader={FileRow.Loader}
					Empty={
						<EmptyView icon={VideoLibrary} message={t("videos-map.no-video")} />
					}
					Footer={
						<AddVideo
							onSelect={(video) =>
								setEdited((e) => ({
									...e,
									[video.id]: {
										id: video.id,
										path: video.path,
										episodes: movie ?? video.guess.episodes,
									},
								}))
							}
						/>
					}
				/>
			</View>
			<View className="gap-3 border-t border-outline px-6 py-4">
				{(invalid > 0 || failed || importError) && (
					<SubP className="text-[13px] text-rose-600 dark:text-rose-300">
						{invalid > 0
							? t("admin.unmatched.invalid", { count: invalid })
							: (failed ?? importError)}
					</SubP>
				)}
				{importing && !failed && !importError && (
					<SubP className="text-[13px]">{t("admin.unmatched.importing")}</SubP>
				)}
				{!importing && !invalid && !failed && !importError && unlinked > 0 && (
					<SubP className="text-[13px]">
						{t("admin.unmatched.unlinked", { count: unlinked })}
					</SubP>
				)}
				<Button
					text={
						show.id === current?.id
							? t("misc.save")
							: onLinked
								? t("show.remap")
								: t("admin.unmatched.match-files", { count: videos.length })
					}
					onPress={async () => {
						setFailed(null);
						try {
							await link.mutate(show as Show);
							if (onLinked) await onLinked(show as Show);
							else if (router.canGoBack()) router.back();
						} catch (e: any) {
							setFailed(
								e?.status === 422
									? t("admin.unmatched.link-failed")
									: e?.key === "offline"
										? t("errors.connection")
										: (e?.message ?? t("errors.unknown")),
							);
						}
					}}
					disabled={link.isPending || isLoading || importing || invalid > 0}
					className="h-10 self-end px-5"
				/>
			</View>
		</>
	);
};

const guessLabel = (x: EpisodeGuess) => {
	if (x.slug) return x.name ?? x.slug;
	// absolute numbering, not an entry kind
	if (x.season === null) return `E${x.episode}`;
	return entryDisplayNumber(toOption(x));
};

const guessKey = (x: EpisodeGuess) =>
	x.slug ? `slug-${x.slug}` : `${x.season}-${x.episode}`;

// a fake entry for the combobox values, matched to the list's entries by `guessKey`
const toOption = (x: EpisodeGuess) =>
	({
		id: guessKey(x),
		kind: x.slug ? "movie" : "episode",
		seasonNumber: x.season,
		episodeNumber: x.episode,
		slug: x.slug,
		name: x.name,
	}) as Entry;

const sanitize = {
	episode: (v: string) => v.replace(/\D/g, ""),
	// `-` removes the season (absolute numbering)
	season: (v: string) => (/^\s*[-–]/.test(v) ? "-" : v.replace(/\D/g, "")),
	// an offset is signed, default to shifting forward
	offset: (v: string) => {
		const digits = v.replace(/\D/g, "");
		const sign = v.match(/^\s*([+-])/)?.[1];
		if (!digits) return sign ?? "";
		return `${sign ?? "+"}${digits}`;
	},
};

const NumberField = ({
	label,
	kind,
	value,
	setValue,
	placeholder,
	ariaLabel,
	className,
}: {
	label: string;
	kind: keyof typeof sanitize;
	value: string;
	setValue: (v: string) => void;
	placeholder?: string;
	ariaLabel: string;
	className?: string;
}) => {
	return (
		<View className="flex-row items-center">
			<SubP className="text-[11px] font-semibold">{label}</SubP>
			<RNTextInput
				value={value}
				onChangeText={(v) => setValue(sanitize[kind](v))}
				placeholder={placeholder}
				placeholderTextColorClassName="accent-slate-400"
				keyboardType={kind === "episode" ? "number-pad" : "numeric"}
				aria-label={ariaLabel}
				textAlignVertical="center"
				// @ts-expect-error not yet in typescript i think
				includeFontPadding={false}
				className={cn(
					"h-9 py-0 pr-1.5 pl-1 font-sans text-sm text-slate-900 outline-0 dark:text-slate-100",
					className,
				)}
			/>
		</View>
	);
};

// quick way to map a file to a single episode by typing its number
const QuickInput = ({
	episodes,
	setEpisodes,
	error,
}: {
	episodes: EpisodeGuess[];
	setEpisodes: (episodes: EpisodeGuess[]) => void;
	error: boolean;
}) => {
	const { t } = useTranslation();
	const single =
		episodes.length === 1 && !episodes[0].slug ? episodes[0] : null;
	const [season, setSeason] = useState(single?.season?.toString() ?? "");
	const [episode, setEpisode] = useState(single?.episode?.toString() ?? "");

	useEffect(() => {
		if (episodes.length) setSeason(single?.season?.toString() ?? "");
		setEpisode(single?.episode?.toString() ?? "");
	}, [episodes.length, single?.season, single?.episode]);

	const commit = (season: string, episode: string) => {
		if (episode)
			setEpisodes([
				{
					season: season === "" || season === "-" ? null : Number(season),
					episode: Number(episode),
				},
			]);
		else if (single) setEpisodes([]);
	};

	return (
		<View
			className={cn(
				"h-9 flex-row items-center gap-1 rounded-lg bg-slate-500/12 pl-2.5",
				"ring-highlight focus-within:ring-2",
				error && "ring-2 ring-rose-500",
			)}
		>
			<NumberField
				label="S"
				kind="season"
				value={season}
				setValue={(x) => {
					setSeason(x);
					commit(x, episode);
				}}
				placeholder="–"
				ariaLabel={t("admin.unmatched.season")}
				className="w-7"
			/>
			<NumberField
				label="E"
				kind="episode"
				value={episode}
				setValue={(x) => {
					setEpisode(x);
					commit(season, x);
				}}
				placeholder={episodes.length > 1 ? "…" : "–"}
				ariaLabel={t("admin.unmatched.episode", { number: episode })}
				className="w-11"
			/>
		</View>
	);
};

const EpisodePicker = ({
	episodes,
	setEpisodes,
	serie,
	error,
	exists,
	resolve,
}: {
	episodes: EpisodeGuess[];
	setEpisodes: (episodes: EpisodeGuess[]) => void;
	// unset while the show is imported, its episodes can't be listed yet
	serie?: string;
	error: boolean;
	exists?: (ep: EpisodeGuess) => boolean | undefined;
	resolve?: (ep: EpisodeGuess) => Entry | undefined;
}) => {
	const { t } = useTranslation();

	return (
		<ComboBox
			multiple
			label={t("admin.unmatched.pick-episodes")}
			searchPlaceholder={t("navbar.search")}
			// E8 (absolute) shows its entry (ex: S1:E8) as checked
			values={episodes.map((x) => resolve?.(x) ?? toOption(x))}
			disabled={!serie}
			Trigger={({ className, ...props }) => {
				return (
					<PressableFeedback
						className={cn(
							"group h-9 w-36 flex-row items-center justify-between gap-1 rounded-full pr-2 pl-3.5 outline-0",
							"ring-highlight focus-visible:ring-3",
							episodes.length
								? "bg-slate-500/15 highlighted:bg-slate-500/25"
								: "border border-dashed border-slate-500/50 highlighted:bg-slate-500/15",
							error && "bg-rose-500/15 ring-2 ring-rose-500",
							className as string,
						)}
						{...props}
					>
						{!serie ? (
							<Skeleton className="h-3.5 flex-1" />
						) : (
							<P
								numberOfLines={1}
								className={cn(
									"shrink text-[13px] font-semibold",
									!episodes.length &&
										"font-medium text-slate-500 dark:text-slate-400",
									error && "text-rose-700 dark:text-rose-200",
								)}
							>
								{episodes.length
									? episodes
											.map((x) => {
												const entry =
													x.season === null && !x.slug ? resolve?.(x) : null;
												return entry
													? entryDisplayNumber(entry) || (entry.name ?? "")
													: guessLabel(x);
											})
											.join(", ")
									: t("admin.unmatched.no-episode")}
							</P>
						)}
						<Icon icon={ExpandMore} className="h-4.5 w-4.5" />
					</PressableFeedback>
				);
			}}
			query={(q) => EpisodePicker.query(serie!, q)}
			getKey={(x) => guessKey(toGuess(x))}
			getLabel={(x) =>
				[entryDisplayNumber(x), x.name].filter((x) => x).join(" - ")
			}
			onValueChange={(entries) =>
				setEpisodes(
					entries
						.map(toGuess)
						// picking from the list fixes the row, drop what doesn't exist
						.filter((x) => exists?.(x) !== false),
				)
			}
		/>
	);
};

EpisodePicker.query = (
	serie: string,
	query: string,
): QueryIdentifier<Entry> => ({
	schema: Entry,
	path: ["api", "series", serie, "entries"],
	params: { query },
	infinite: true,
});

const FileRow = ({
	path,
	episodes,
	setEpisodes,
	files,
	serie,
	selected,
	onSelect,
	exists,
	resolve,
}: {
	path?: string;
	episodes: EpisodeGuess[];
	setEpisodes: (episodes: EpisodeGuess[]) => void;
	// movies: files can't be mapped to episodes
	files: boolean;
	serie?: string;
	selected: boolean;
	onSelect: (e: GestureResponderEvent) => void;
	// false when the episode isn't in the show, undefined while unknown
	exists?: (ep: EpisodeGuess) => boolean | undefined;
	resolve?: (ep: EpisodeGuess) => Entry | undefined;
}) => {
	const { t } = useTranslation();
	const missing = episodes.filter((x) => exists?.(x) === false);

	return (
		<View
			className={cn(
				"mx-3 flex-row flex-wrap items-center gap-x-3 gap-y-2 rounded-xl py-2 pr-2 pl-3 select-none",
				files
					? ["hover:bg-card", !selected && "opacity-60"]
					: selected
						? "bg-selected"
						: "hover:bg-card",
			)}
		>
			<PressableFeedback
				onPress={onSelect}
				role="checkbox"
				aria-checked={selected}
				className="min-w-0 flex-1 basis-56 flex-row items-center gap-3 rounded-md py-1 ring-highlight outline-0 focus-visible:ring-3"
			>
				<Checkbox checked={selected} />
				<View className="min-w-0 flex-1 gap-0.5">
					<P
						numberOfLines={1}
						className="text-sm font-semibold text-slate-900 dark:text-slate-50"
					>
						{path?.split("/").pop()}
					</P>
					<SubP numberOfLines={1} className="text-[12.5px]">
						{path?.split("/").slice(0, -1).join("/")}
					</SubP>
					{missing.length > 0 && (
						<SubP className="text-xs text-rose-600 dark:text-rose-300">
							{t("admin.unmatched.not-found", {
								episodes: missing.map(guessLabel).join(", "),
							})}
						</SubP>
					)}
				</View>
			</PressableFeedback>
			{!files && (
				<View className="ml-auto flex-row items-center gap-3">
					<QuickInput
						episodes={episodes}
						setEpisodes={setEpisodes}
						error={missing.length > 0}
					/>
					<EpisodePicker
						episodes={episodes}
						setEpisodes={setEpisodes}
						serie={serie}
						error={missing.length > 0}
						exists={exists}
						resolve={resolve}
					/>
				</View>
			)}
		</View>
	);
};

FileRow.Loader = () => {
	return (
		<View className="mx-3 flex-row items-center gap-3 py-2 pr-2 pl-3">
			<View className="flex-1 gap-1.5">
				<Skeleton className="h-4 w-1/2" />
				<Skeleton className="h-3 w-1/3" />
			</View>
			<Skeleton variant="custom" className="h-9 w-24 rounded-full" />
		</View>
	);
};

// loads every entry of the show to flag numbers that don't exist
const useEpisodeCheck = (serie?: string) => {
	// a failure only disables the check
	const { items, hasNextPage, isFetching, fetchNextPage } = useInfiniteDLE(
		{
			schema: Entry,
			path: ["api", "series", serie ?? "", "entries"],
			params: { limit: 250 },
			infinite: true,
			enabled: !!serie,
		},
		{ returnError: true },
	);
	useEffect(() => {
		if (hasNextPage && !isFetching) fetchNextPage();
	}, [hasNextPage, isFetching, fetchNextPage]);

	// absolute numbers (`null-${order}`) point to their seasoned entry
	const entries = useMemo(
		() =>
			new Map(
				items.flatMap((x) => [
					[guessKey(toGuess(x)), x] as const,
					[`null-${x.order}`, x] as const,
				]),
			),
		[items],
	);

	return {
		// false when the episode isn't in the show, undefined while unknown
		exists: (ep: EpisodeGuess) =>
			serie && !hasNextPage && !isFetching && items.length > 0
				? entries.has(guessKey(ep))
				: undefined,
		resolve: (ep: EpisodeGuess) => entries.get(guessKey(ep)),
	};
};

// selection with shift-click ranges
const useSelection = (ids: string[]) => {
	const [selected, setSelected] = useState<string[]>([]);
	const [anchor, setAnchor] = useState<number | null>(null);

	return {
		selected,
		toggleAll: () => setSelected(selected.length === ids.length ? [] : ids),
		select: (index: number, e: GestureResponderEvent) => {
			const value = !selected.includes(ids[index]);
			const range =
				anchor !== null && (e.nativeEvent as unknown as MouseEvent).shiftKey
					? ids.slice(Math.min(anchor, index), Math.max(anchor, index) + 1)
					: [ids[index]];
			setSelected(
				value
					? [...new Set([...selected, ...range])]
					: selected.filter((x) => !range.includes(x)),
			);
			setAnchor(index);
		},
	};
};

// sets the season & shifts the episodes of the selected videos (or all of them)
const ShiftBar = ({
	videos,
	selected,
	toggleAll,
	onChange,
	className,
}: {
	videos: { id: string; path?: string; episodes: EpisodeGuess[] }[];
	selected: string[];
	toggleAll: () => void;
	onChange: (
		videos: { id: string; path?: string; episodes: EpisodeGuess[] }[],
	) => void;
	className?: string;
}) => {
	const { t } = useTranslation();
	const [season, setSeason] = useState("");
	const [offset, setOffset] = useState("");

	return (
		<View
			className={cn(
				"flex-row flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-card py-2 pr-2 pl-3",
				className,
			)}
		>
			<PressableFeedback
				onPress={toggleAll}
				role="checkbox"
				aria-checked={selected.length > 0 && selected.length === videos.length}
				aria-label={t("admin.unmatched.select-all")}
				className="min-w-28 flex-1 flex-row items-center gap-3 self-stretch rounded-md ring-highlight outline-0 focus-visible:ring-3"
			>
				<Checkbox
					checked={selected.length > 0 && selected.length === videos.length}
				/>
				<P
					numberOfLines={1}
					className="shrink text-sm font-semibold text-slate-900 dark:text-slate-50"
				>
					{selected.length
						? t("admin.unmatched.selected", { count: selected.length })
						: t("admin.unmatched.files", { count: videos.length })}
				</P>
			</PressableFeedback>
			<View className="ml-auto flex-row items-center gap-3">
				<View className="h-9 flex-row items-center gap-1 rounded-lg bg-slate-500/12 pl-2.5 ring-highlight focus-within:ring-2">
					<NumberField
						label={t("admin.unmatched.season")}
						kind="season"
						value={season}
						setValue={setSeason}
						placeholder="X"
						ariaLabel={t("admin.unmatched.season")}
						className="w-8"
					/>
					<NumberField
						label={t("player.episodes")}
						kind="offset"
						value={offset}
						setValue={setOffset}
						placeholder="+0"
						ariaLabel={t("player.episodes")}
						className="w-12"
					/>
				</View>
				<Button
					text={
						selected.length
							? t("admin.unmatched.apply")
							: t("admin.unmatched.apply-all")
					}
					disabled={season === "" && !Number(offset)}
					onPress={() => {
						onChange(
							videos
								.filter((x) => !selected.length || selected.includes(x.id))
								.map((x) => ({
									...x,
									episodes: x.episodes.map((ep) =>
										ep.slug
											? ep
											: {
													// `-` removes the season (absolute numbering), empty keeps it
													season:
														season === "-"
															? null
															: season
																? Number(season)
																: ep.season,
													episode:
														ep.episode !== null
															? ep.episode + (Number(offset) || 0)
															: null,
												},
									),
								})),
						);
						setSeason("");
						setOffset("");
					}}
					className="h-9 px-4"
					textClassName="text-[13px]"
				/>
			</View>
		</View>
	);
};

const AddVideo = ({ onSelect }: { onSelect: (video: Video) => void }) => {
	const { t } = useTranslation();

	return (
		<View className="px-3 pt-2 pb-6">
			<ComboBox
				Trigger={(props) => {
					return (
						// @ts-expect-error prop mismatch due to generic
						<Button
							icon={LibraryAdd}
							text={t("videos-map.add")}
							className="h-14 rounded-xl border border-dashed border-slate-500/50 bg-transparent highlighted:border-accent highlighted:bg-slate-500/10"
							textClassName="text-[15px] font-semibold text-slate-900 dark:text-slate-100"
							iconClassName="h-6 w-6 fill-slate-900 dark:fill-slate-100"
							{...props}
						/>
					);
				}}
				label={t("videos-map.add")}
				searchPlaceholder={t("navbar.search")}
				contentClassName="w-[36rem]"
				value={null}
				query={AddVideo.query}
				getKey={(x) => x.id}
				getLabel={(x) => x.path.split("/").pop()!}
				getSubLabel={(x) => x.path.split("/").slice(0, -1).join("/")}
				onValueChange={(x) => {
					if (x) onSelect(x);
				}}
			/>
		</View>
	);
};

AddVideo.query = (query: string): QueryIdentifier<Video> => ({
	schema: Video,
	path: ["api", "videos"],
	params: { query, sort: "path" },
	infinite: true,
});
