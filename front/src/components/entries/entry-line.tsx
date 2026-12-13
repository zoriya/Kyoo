import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import MultipleVideos from "@material-symbols/svg-400/rounded/subscriptions-fill.svg";
import { useState } from "react";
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
	Heading,
	Icon,
	Image,
	Link,
	PressableFeedback,
	rem,
	Skeleton,
	SubP,
	ThumbnailBackground,
	tooltip,
	useHighlighted,
} from "~/primitives";
import { DownloadButton } from "~/ui/downloads/button";
import { cn, displayRuntime } from "~/utils";

export const EntryLine = ({
	id,
	kind,
	slug,
	serieSlug,
	name,
	tagline,
	thumbnail,
	poster,
	description,
	displayNumber,
	airDate,
	runtime,
	watchedPercent,
	href,
	className,
	onSelectVideos,
	videos = [],
	...props
}: {
	id: string;
	kind: "episode" | "movie" | "special";
	slug: string;
	// if show slug is null, disable "Go to show" in the context menu
	serieSlug: string | null;
	displayNumber: string;
	name: string | null;
	tagline?: string | null;
	description: string | null;
	thumbnail: KImage | null;
	poster?: KImage | null;
	airDate: Date | null;
	runtime: number | null;
	watchedPercent: number | null;
	href: string | null;
	onSelectVideos?: (download?: boolean) => void;
	videos: Entry["videos"];
} & PressableProps) => {
	const [moreOpened, setMoreOpened] = useState(false);
	const [highlighted, highlight] = useHighlighted();
	const { t } = useTranslation();
	const [self, setSelf] = useState<ViewInstance | null>(null);
	const [expand, setExpand] = useState<ViewInstance | null>(null);
	const [videosButton, setVideosButton] = useState<ViewInstance | null>(null);

	return (
		<FocusGroup autoFocus focusable trapFocusLeft trapFocusRight>
			<Link
				href={moreOpened ? undefined : href}
				onLongPress={() => setMoreOpened(true)}
				{...highlight}
				disabled={Platform.isTV ? false : undefined}
				ref={setSelf}
				// @ts-expect-error tvos also accepts refs, not only node handles
				nextFocusRight={videosButton ?? expand}
				scrollSnapAlign="center"
				className={cn(
					"group flex-row items-center p-1",
					href === null && "opacity-50",
					className,
				)}
				{...props}
			>
				<ThumbnailBackground
					src={poster ?? thumbnail}
					quality="low"
					alt=""
					className={cn(
						"mr-1 w-1/5 shrink-0 rounded",
						poster ? "aspect-2/3" : "aspect-video",
						"ring-accent group-highlighted:ring-3",
					)}
				>
					{(watchedPercent ?? 0) >= 100 ? (
						<View className="absolute top-0 right-0 m-1.5 rounded-full bg-gray-950/70 p-1">
							<Icon
								icon={Check}
								className="h-4 w-4 fill-slate-50 dark:fill-slate-50"
							/>
						</View>
					) : (
						(watchedPercent ?? 0) > 0 && (
							<ItemProgress watchPercent={watchedPercent ?? 0} />
						)
					)}
				</ThumbnailBackground>
				<View className="m-1 mx-2 flex-1">
					<View className="mb-5 md:flex-row">
						<View className="shrink">
							<Heading
								className={cn(
									"shrink text-lg font-medium",
									"group-highlighted:underline",
								)}
							>
								{[displayNumber, name ?? t("show.episodeNoMetadata")]
									.filter((x) => x)
									.join(" · ")}
							</Heading>
							{tagline && <Heading>{tagline}</Heading>}
						</View>
						<View className="flex-row justify-between md:ml-auto">
							<View className="flex-row justify-between max-sm:flex-col sm:grow md:grow-0 md:flex-row-reverse md:items-center md:justify-end">
								<SubP>
									{[
										airDate
											? // @ts-expect-error Source https://www.i18next.com/translation-function/formatting#datetime
												t("{{val, datetime}}", { val: airDate })
											: null,
										displayRuntime(runtime),
									]
										.filter((item) => item != null)
										.join(" · ")}
								</SubP>
								{videos.length > 1 && (
									<PressableFeedback
										ref={setVideosButton}
										// @ts-expect-error tvos also accepts refs, not only node handles
										nextFocusLeft={self}
										// @ts-expect-error tvos also accepts refs, not only node handles
										nextFocusRight={expand}
										onFocus={(e) => e.stopPropagation()}
										onBlur={(e) => e.stopPropagation()}
										onPress={(e) => {
											e.preventDefault();
											onSelectVideos?.();
										}}
										className={cn(
											"shrink grow-0 flex-row items-center overflow-hidden rounded-2xl bg-popover p-2 md:mx-4",
											"outline-0 outline-accent highlighted:outline-3",
										)}
										{...tooltip(t("show.multiVideos"))}
									>
										<Icon
											icon={MultipleVideos}
											className="fill-accent dark:fill-slate-400"
										/>
										<SubP className="ml-2">
											{t("show.videosCount", { number: videos.length })}
										</SubP>
									</PressableFeedback>
								)}
							</View>
							<DownloadButton
								videos={videos}
								onSelectVideos={() => onSelectVideos?.(true)}
								className="ml-2"
							/>
							{/* the menu is in the layout flow, mounting it on hover shifts the text on web */}
							{(Platform.OS === "web" || highlighted || moreOpened) && (
								<EntryContext
									id={id}
									kind={kind}
									slug={slug}
									serieSlug={serieSlug}
									videoSlug={videos.length === 1 ? videos[0].slug : null}
									onSelectVideos={
										videos.length > 1 ? onSelectVideos : undefined
									}
									name={[displayNumber, name ?? t("show.episodeNoMetadata")]
										.filter((x) => x)
										.join(" · ")}
									subtitle={[
										airDate
											? // @ts-expect-error Source https://www.i18next.com/translation-function/formatting#datetime
												t("{{val, datetime}}", { val: airDate })
											: null,
										displayRuntime(runtime),
									]
										.filter((item) => item != null)
										.join(" · ")}
									thumbnail={thumbnail}
									href={href}
									watchedPercent={watchedPercent ?? 0}
									isOpen={moreOpened}
									setOpen={(v) => setMoreOpened(v)}
									className={cn(
										"ml-3 flex self-end opacity-0 focus-visible:opacity-100 native:hidden group-highlighted:opacity-100",
										moreOpened && "opacity-100",
									)}
								/>
							)}
						</View>
					</View>
					<CroppedText
						numberOfLines={3}
						iconProps={{
							ref: setExpand,
							// @ts-expect-error tvos also accepts refs, not only node handles
							nextFocusLeft: videosButton ?? self,
							onFocus: (e) => e.stopPropagation(),
							onBlur: (e) => e.stopPropagation(),
						}}
					>
						{description}
					</CroppedText>
				</View>
			</Link>
		</FocusGroup>
	);
};

EntryLine.Loader = ({ className, ...props }: { className?: string }) => {
	return (
		<View className={cn("flex-row items-center", className)} {...props}>
			<Image.Loader className="shring-0 m-1 aspect-video w-1/5" />
			<View className="m-1 flex-1">
				<View className="flex-1 flex-row justify-between">
					<Skeleton className="w-2/5" />
					<Skeleton className="w-1/10" />
				</View>
				<Skeleton />
			</View>
		</View>
	);
};

EntryLine.layout = {
	numColumns: 1,
	size: rem(42.5),
	layout: "vertical",
	gap: rem(1),
} satisfies Layout;
