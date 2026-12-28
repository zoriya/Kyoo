import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import FilterNone from "@material-symbols/svg-400/rounded/filter_none.svg";
import CloudOff from "@material-symbols/svg-400/rounded/videocam_off.svg";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	type PressableProps,
	View,
	type ViewInstance,
} from "react-native";
import { EntryContext } from "~/components/items/context-menus";
import { ItemProgress } from "~/components/items/item-grid";
import type { Layout } from "~/data";
import type { Entry, KImage } from "~/models";
import {
	CroppedText,
	FocusGroup,
	Icon,
	Image,
	Link,
	P,
	PressableFeedback,
	rem,
	Skeleton,
	ThumbnailBackground,
} from "~/primitives";
import { DownloadStatus } from "~/ui/downloads/button";
import { cn, displayRuntime } from "~/utils";

export const EntryLine = ({
	id,
	kind,
	slug,
	serieSlug,
	name,
	thumbnail,
	description,
	displayNumber,
	airDate,
	runtime,
	watchedPercent,
	href,
	upNext = false,
	className,
	onSelectVideos,
	videos = [],
	showName,
	meta: metaOverride,
	action,
	onPress,
	...props
}: {
	id: string;
	kind: "episode" | "movie" | "special";
	slug: string;
	// if show slug is null, disable "Go to show" in the context menu
	serieSlug: string | null;
	displayNumber: string;
	name: string | null;
	description: string | null;
	thumbnail: KImage | null;
	airDate: Date | null;
	runtime: number | null;
	watchedPercent: number | null;
	href: string | null;
	upNext?: boolean;
	onSelectVideos?: (download?: boolean) => void;
	videos: Entry["videos"];
	// shown above the name, for lists mixing shows
	showName?: string;
	// replaces the air date & runtime
	meta?: string;
	// shown on the right, a download's pause button for example
	action?: ReactNode;
	className?: string;
} & PressableProps) => {
	const { t } = useTranslation();
	const [moreOpened, setMoreOpened] = useState(false);
	const [self, setSelf] = useState<ViewInstance | null>(null);
	const [videosButton, setVideosButton] = useState<ViewInstance | null>(null);
	const multi = (videos?.length ?? 0) > 1;
	const meta =
		metaOverride ??
		[
			airDate
				? // @ts-expect-error Source https://www.i18next.com/translation-function/formatting#datetime
					t("{{val, datetime}}", { val: airDate })
				: null,
			displayRuntime(runtime),
		]
			.filter((x) => x)
			.join(" · ");

	return (
		<FocusGroup autoFocus focusable trapFocusLeft trapFocusRight>
			<Link
				href={moreOpened || multi || !videos?.length ? null : href}
				onLongPress={() => setMoreOpened(true)}
				ref={setSelf}
				// @ts-expect-error tvos also accepts refs, not only node handles
				nextFocusRight={videosButton}
				scrollSnapAlign="center"
				aria-label={t("show.playEntry", { entry: displayNumber })}
				className={cn(
					"group rounded-xl p-3 outline-0 hover:bg-card",
					upNext &&
						"bg-selected ring-1 ring-accent-bright/40 hover:bg-selected",
					className,
				)}
				{...props}
				// callers' onPress only plays a single video, open the picker for multiple
				onPress={multi && onSelectVideos ? () => onSelectVideos() : onPress}
			>
				<View className="flex-row flex-wrap items-start gap-x-4 md:relative md:min-h-31.5 md:pl-60">
					<View className="w-32 shrink-0 overflow-hidden rounded-lg ring-highlight md:absolute md:top-0 md:left-0 md:w-56 group-highlighted:ring-3">
						<ThumbnailBackground
							src={thumbnail}
							quality="low"
							alt=""
							className={cn(
								"aspect-video w-full",
								!videos?.length && "grayscale",
							)}
						>
							<DownloadStatus
								videoIds={videos?.map((x) => x.id) ?? []}
								className="top-0 left-0 m-1"
							/>
							{(watchedPercent ?? 0) >= 100 && (
								<View className="absolute top-0 right-0 m-1.5 rounded-full bg-gray-950/70 p-1">
									<Icon
										icon={Check}
										className="h-4 w-4 fill-slate-50 dark:fill-slate-50"
									/>
								</View>
							)}
							{(watchedPercent ?? 0) < 100 && (
								<ItemProgress watchPercent={watchedPercent ?? 0} />
							)}
							{!videos?.length && (
								<View className="absolute bottom-0 left-0 m-1.5 flex-row items-center gap-1 rounded-full bg-gray-950/70 px-2 py-0.5">
									<Icon
										icon={CloudOff}
										className="h-3 w-3 fill-slate-50 dark:fill-slate-50"
									/>
									<P className="text-xs font-semibold text-slate-50 dark:text-slate-50">
										{t("show.notAvailable")}
									</P>
								</View>
							)}
						</ThumbnailBackground>
					</View>
					<View className="min-w-0 flex-1 gap-1">
						{(upNext || multi) && (
							<View className="flex-row flex-wrap gap-1.5">
								{upNext && (
									<View className="rounded-md bg-accent px-2 py-0.5">
										<P className="text-xs font-semibold tracking-wider text-white uppercase dark:text-white">
											{[
												t("show.nextUp"),
												(watchedPercent ?? 0) > 0 &&
													(watchedPercent ?? 0) < 100 &&
													runtime &&
													t("show.minLeft", {
														count: Math.round(
															(runtime * (100 - watchedPercent!)) / 100,
														),
													}),
											]
												.filter((x) => x)
												.join(" · ")}
										</P>
									</View>
								)}
								{multi && (
									<PressableFeedback
										ref={setVideosButton}
										// @ts-expect-error tvos also accepts refs, not only node handles
										nextFocusLeft={self}
										onFocus={(e) => e.stopPropagation()}
										onBlur={(e) => e.stopPropagation()}
										onPress={(e) => {
											e.preventDefault();
											onSelectVideos?.();
										}}
										aria-label={t("show.multiVideos")}
										className="flex-row items-center gap-1 rounded-md bg-outline px-2 py-0.5 ring-highlight outline-0 highlighted:ring-2"
									>
										<Icon
											icon={FilterNone}
											className="h-3 w-3 fill-slate-700 dark:fill-slate-200"
										/>
										<P className="text-xs font-semibold text-slate-700 dark:text-slate-200">
											{t("show.videosCount", { number: videos!.length })}
										</P>
									</PressableFeedback>
								)}
							</View>
						)}
						{showName && (
							<P
								numberOfLines={1}
								className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
							>
								{showName}
							</P>
						)}
						<P
							// keeps the show name, title & meta beside the thumbnail
							numberOfLines={showName ? 1 : 2}
							className={cn(
								"font-semibold text-slate-900 dark:text-white",
								"group-highlighted:underline",
								!videos?.length && "text-slate-600 dark:text-slate-300",
							)}
						>
							{(kind === "movie" || displayNumber) && (
								<P className="font-medium text-slate-500 dark:text-slate-400">
									{`${kind === "movie" ? t("show.movie") : displayNumber} `}
								</P>
							)}
							{name ?? t("show.episodeNoMetadata")}
						</P>
						<P className="text-xs text-slate-500 dark:text-slate-400">{meta}</P>
					</View>
					{action && <View className="-mx-2 self-center">{action}</View>}
					{(Platform.OS === "web" || moreOpened) && (
						<EntryContext
							id={id}
							kind={kind}
							slug={slug}
							serieSlug={serieSlug}
							videoSlug={videos?.length === 1 ? videos[0].slug : null}
							onSelectVideos={multi ? onSelectVideos : undefined}
							name={[displayNumber, name ?? t("show.episodeNoMetadata")]
								.filter((x) => x)
								.join(" ")}
							subtitle={meta}
							thumbnail={thumbnail}
							href={href}
							watchedPercent={watchedPercent ?? 0}
							isOpen={moreOpened}
							setOpen={(v) => setMoreOpened(v)}
							className="-mr-2 self-start native:hidden"
						/>
					)}
					<CroppedText
						numberOfLines={2}
						labelClassName="font-semibold text-accent dark:text-purple-300"
						className="mt-2 w-full text-sm text-slate-600 dark:text-slate-300"
					>
						{description}
					</CroppedText>
				</View>
			</Link>
		</FocusGroup>
	);
};

EntryLine.Loader = ({ className }: { className?: string }) => (
	<View className={cn("p-3", className)}>
		<View className="flex-row items-start gap-4">
			<Image.Loader className="aspect-video w-32 shrink-0 rounded-lg md:w-56" />
			<View className="flex-1 gap-2 pt-1">
				<Skeleton className="w-2/5" />
				<Skeleton className="h-3 w-1/5" />
				<Skeleton lines={2} className="max-md:hidden" />
			</View>
		</View>
		<Skeleton lines={2} className="mt-2 md:hidden" />
	</View>
);

EntryLine.layout = {
	numColumns: 1,
	size: rem(36),
	layout: "vertical",
	gap: 0,
} satisfies Layout;
