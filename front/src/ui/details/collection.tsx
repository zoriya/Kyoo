import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ShowContext } from "~/components/items/context-menus";
import { RequestFab } from "~/components/items/item-grid";
import { Rating } from "~/components/rating";
import { InfiniteFetch, type QueryIdentifier, useDLE } from "~/data";
import { type Collection, Show } from "~/models";
import { showImages } from "~/models/utils/images";
import {
	Button,
	Image,
	Link,
	P,
	Poster,
	rem,
	Skeleton,
	useBreakpointValue,
} from "~/primitives";
import { useSetting } from "~/ui/settings/base";
import { cn, displayRuntime, getDisplayDate, useQueryState } from "~/utils";
import { HeaderBackground, useScrollNavbar } from "../navbar";
import { Footer } from "./about";
import { Header } from "./hero";

const CollectionItem = ({ item, upNext }: { item: Show; upNext: boolean }) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	if (item.kind === "collection") return null;

	return (
		<View className="w-full max-w-7xl self-center px-4 py-0.5 max-md:px-2 md:px-10">
			<View
				className={cn(
					"group rounded-[14px] p-3.5 hover:bg-card max-md:px-2 max-md:py-2.5",
					upNext &&
						"bg-selected ring-1 ring-accent-bright/40 hover:bg-selected",
				)}
			>
				<Link
					href={item.href}
					aria-label={item.name}
					className="absolute inset-0 outline-0"
				/>
				<View
					pointerEvents="box-none"
					className="flex-row flex-wrap items-start gap-x-3.5 md:relative md:min-h-45 md:pl-36"
				>
					<View
						pointerEvents="none"
						className="w-21 shrink-0 md:absolute md:top-0 md:left-0 md:w-30"
					>
						<Poster
							src={showImages(item, preferOriginal).poster}
							quality="low"
							alt=""
							className={cn(
								"w-full rounded-lg ring-highlight md:rounded-[10px] group-highlighted:ring-3",
								!item.isAvailable && "grayscale",
							)}
						/>
					</View>
					<View
						pointerEvents="none"
						className="min-w-0 flex-1 gap-1 pt-1 md:gap-1.5"
					>
						<P
							numberOfLines={2}
							className="text-[15px] leading-5 font-semibold text-slate-900 md:text-lg dark:text-white group-highlighted:underline"
						>
							{item.name}
						</P>
						<View className="flex-row flex-wrap items-center gap-x-1.5">
							<P className="text-xs text-slate-500 md:text-[13px] dark:text-slate-400">
								{[
									getDisplayDate(item),
									!item.isAvailable && t("show.notAvailable"),
									item.kind === "movie"
										? displayRuntime(item.runtime)
										: item.isAvailable &&
											t("show.episodeCount", { count: item.availableCount }),
								]
									.filter((x) => x)
									.join(" · ")}
							</P>
							{Object.keys(item.rating).length > 0 && (
								<>
									<P className="text-xs text-slate-400 md:text-[13px] dark:text-slate-500">
										·
									</P>
									<Rating
										rating={item.rating}
										iconClassName="h-3.5 w-3.5 fill-amber-500 dark:fill-amber-500"
										textClassName="text-xs text-slate-500 md:text-[13px] dark:text-slate-400"
									/>
								</>
							)}
						</View>
					</View>
					<ShowContext
						id={item.id}
						kind={item.kind}
						slug={item.slug}
						name={item.name}
						className="-mr-2 self-start"
					/>
					<View pointerEvents="box-none" className="w-full">
						<P
							pointerEvents="none"
							numberOfLines={2}
							className="mt-1 max-w-190 text-[13px] leading-5 text-slate-600 md:text-sm md:leading-6 dark:text-slate-300"
						>
							{item.description ?? t("show.noOverview")}
						</P>
						{item.playHref ? (
							<Button
								as={Link}
								href={item.playHref}
								icon={PlayArrow}
								text={
									item.watchStatus?.status === "completed"
										? t("show.rewatch")
										: t("show.play")
								}
								variant={upNext ? "primary" : "outline"}
								className="mt-2 self-start py-2 pr-4 pl-3 md:mt-1.5"
								iconClassName="mr-1.5 h-4 w-4"
								textClassName="text-sm"
							/>
						) : (
							!item.isAvailable &&
							item.request !== undefined && (
								<RequestFab
									Trigger={Button}
									kind={item.kind}
									slug={item.slug}
									seasonsCount={
										item.kind === "serie" ? item.seasonsCount : null
									}
									request={item.request}
									variant="outline"
									className="mt-2 self-start py-2 pr-4 pl-3 md:mt-1.5"
									iconClassName="mr-1.5 h-4 w-4"
									textClassName="text-sm"
								/>
							)
						)}
					</View>
				</View>
			</View>
		</View>
	);
};

CollectionItem.Loader = () => {
	return (
		<View className="w-full max-w-7xl self-center px-4 py-0.5 max-md:px-2 md:px-10">
			<View className="flex-row items-start gap-6 p-3.5 max-md:gap-3.5 max-md:px-2 max-md:py-2.5">
				<Image.Loader className="aspect-2/3 w-30 rounded-[10px] max-md:w-21 max-md:rounded-lg" />
				<View className="flex-1 gap-2 pt-1">
					<Skeleton className="h-6 w-2/5 max-md:h-5" />
					<Skeleton className="h-4 w-1/5" />
					<Skeleton lines={2} className="max-w-190" />
					<Skeleton variant="custom" className="mt-1 h-9 w-28 rounded-full" />
				</View>
			</View>
		</View>
	);
};

CollectionItem.layout = {
	numColumns: 1,
	size: rem(52),
	layout: "vertical",
	gap: 0,
} as const;

export const CollectionDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	const { scrollHandler, headerProps } = useScrollNavbar({
		imageHeight: useBreakpointValue({ xs: 360, md: 440, xl: 600 }),
	});
	const { data } = useDLE(Header.query("collection", slug));
	const collection = data as Collection | undefined;
	const upNext =
		collection?.firstShow?.watchStatus?.status !== "completed"
			? collection?.firstShow?.id
			: undefined;

	return (
		<View className="flex-1 bg-background web:from-dark web:from-50% web:to-elevated web:to-50% web:has-[.bg-elevated]:bg-linear-to-b">
			<HeaderBackground {...headerProps} />
			<InfiniteFetch
				query={CollectionDetails.query(slug)}
				layout={CollectionItem.layout}
				placeholderCount={4}
				extraData={upNext}
				onScroll={scrollHandler}
				scrollEventThrottle={16}
				contentContainerClassName="web:has-[.bg-elevated]:bg-linear-to-t web:from-elevated web:from-[2px] web:to-background web:to-[2px]"
				Header={
					<View className="pb-8 max-md:pb-4">
						<Header kind="collection" slug={slug} />
					</View>
				}
				Render={({ item }) => (
					<CollectionItem item={item} upNext={item.id === upNext} />
				)}
				Loader={CollectionItem.Loader}
				Footer={
					collection && (
						<View className="pt-10">
							<Footer data={collection} />
						</View>
					)
				}
			/>
		</View>
	);
};

CollectionDetails.query = (slug: string): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", "collections", slug, "shows"],
	params: {
		sort: ["airDate"],
		with: ["request"],
	},
	infinite: true,
});
