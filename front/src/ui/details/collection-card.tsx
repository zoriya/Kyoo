import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import { Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { type QueryIdentifier, useInfiniteFetch } from "~/data";
import { type Collection, Show } from "~/models";
import { showImages } from "~/models/utils/images";
import {
	H2,
	Icon,
	ImageBackground,
	Link,
	P,
	Poster,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { useSetting } from "~/ui/settings/base";
import { cn, getDisplayDate } from "~/utils";

export const CollectionCard = ({
	collection,
	current,
}: {
	collection: Collection;
	current: string;
}) => {
	const { t } = useTranslation();
	const years = getDisplayDate(collection);

	return (
		<View className="group overflow-hidden rounded-2xl bg-card max-md:-mx-1 max-md:rounded-[14px]">
			<ImageBackground
				src={collection.backdrop ?? collection.thumbnail}
				quality="medium"
				alt=""
				contentPosition={{ top: "30%", left: "50%" }}
				className="gap-5 px-4 py-5 md:px-8 md:py-7 xl:flex-row xl:items-center xl:gap-8"
			>
				<View className="absolute inset-0 bg-linear-to-b from-[rgba(20,20,32,.9)] via-[rgba(20,20,32,.78)] to-[rgba(20,20,32,.9)] xl:bg-linear-to-r xl:from-[rgba(20,20,32,.94)] xl:via-[rgba(20,20,32,.82)] xl:to-[rgba(20,20,32,.45)]" />
				<Link
					href={collection.href}
					aria-label={collection.name}
					className="absolute inset-0 rounded-2xl ring-highlight outline-0 ring-inset max-md:rounded-[14px] highlighted:ring-3"
				/>
				<View pointerEvents="none" className="min-w-0 gap-1.5 xl:flex-1">
					<P className="text-xs font-semibold tracking-[.12em] text-[#d9b3ff] uppercase dark:text-[#d9b3ff]">
						{t("show.partOfCollection")}
					</P>
					<H2 className="text-[22px] font-bold text-white md:text-[26px] dark:text-white group-highlighted:underline">
						{collection.name}
					</H2>
					<Suspense
						fallback={
							<P className="text-sm text-slate-300 dark:text-slate-300">
								{years}
							</P>
						}
					>
						<CollectionStats slug={collection.slug} years={years} />
					</Suspense>
					{collection.description && (
						<P
							numberOfLines={2}
							className="mt-1.5 max-w-130 text-sm leading-6 text-slate-300 dark:text-slate-300"
						>
							{collection.description}
						</P>
					)}
				</View>
				<Suspense
					fallback={
						<View className="flex-row gap-3">
							{[...Array(5)].map((_, i) => (
								<Poster.Loader key={i} className="w-18 rounded-lg md:w-21" />
							))}
						</View>
					}
				>
					<CollectionPosters slug={collection.slug} current={current} />
				</Suspense>
			</ImageBackground>
		</View>
	);
};

const CollectionPosters = ({
	slug,
	current,
}: {
	slug: string;
	current: string;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const { items, hasNextPage } = useInfiniteFetch(
		CollectionPosters.query(slug),
	);
	const slot = useBreakpointValue({ xs: 72, md: 84 }) + 12;
	const [width, setWidth] = useState(0);
	const fit = Math.max(Math.floor((width + 12) / slot), 1);
	const shown =
		items.length > fit || hasNextPage ? items.slice(0, fit - 1) : items;
	const rest = items.length - shown.length;

	return (
		<View
			onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
			pointerEvents={Platform.OS === "web" ? undefined : "box-none"}
			className="-m-1 flex-row gap-3 p-1 xl:flex-1 xl:justify-end web:pointer-events-none"
		>
			{width > 0 &&
				shown.map((x) => (
					<View
						key={x.id}
						pointerEvents={Platform.OS === "web" ? undefined : "box-none"}
						className="w-18 gap-1.5 md:w-21"
					>
						<Link
							href={x.id === current ? null : x.href}
							aria-current={x.id === current ? "page" : undefined}
							aria-label={x.name}
							{...tooltip(x.name)}
							className={cn(
								"rounded-lg ring-highlight outline-0 web:pointer-events-auto",
								x.id === current
									? "ring-2 ring-accent-bright ring-offset-2 ring-offset-background"
									: "highlighted:ring-2",
							)}
						>
							<Poster
								src={showImages(x, preferOriginal).poster}
								quality="low"
								alt=""
								className={cn(
									"w-full rounded-lg",
									x.kind !== "collection" && !x.isAvailable && "grayscale",
								)}
							/>
							{x.kind !== "collection" &&
								x.watchStatus?.status === "completed" && (
									<View className="absolute top-0 right-0 m-1 rounded-full bg-gray-950/70 p-0.5">
										<Icon
											icon={Check}
											className="h-3.5 w-3.5 fill-slate-50 dark:fill-slate-50"
										/>
									</View>
								)}
						</Link>
						<P
							numberOfLines={1}
							className={cn(
								"text-center text-xs",
								x.id === current
									? "font-semibold text-purple-200 dark:text-purple-200"
									: "text-slate-300 dark:text-slate-300",
							)}
						>
							{x.id === current
								? t(x.kind === "movie" ? "show.thisMovie" : "show.thisSerie")
								: (x.kind === "movie" ? x.airDate : x.startAir)?.getFullYear()}
						</P>
					</View>
				))}
			{width > 0 && rest > 0 && (
				<View
					pointerEvents="none"
					className="aspect-2/3 w-18 items-center justify-center gap-0.5 self-start rounded-lg border border-white/20 bg-white/5 md:w-21"
				>
					<P className="font-headers text-2xl font-bold text-white dark:text-white">
						+{rest}
						{hasNextPage ? "+" : ""}
					</P>
					<P className="text-xs text-slate-300 dark:text-slate-300">
						{t("show.moreTitles", { count: rest })}
					</P>
				</View>
			)}
		</View>
	);
};

CollectionPosters.query = (slug: string): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", "collections", slug, "shows"],
	params: { sort: ["airDate"] },
	infinite: true,
});

const CollectionStats = ({
	slug,
	years,
}: {
	slug: string;
	years: string | null;
}) => {
	const { t } = useTranslation();
	const { items, hasNextPage } = useInfiniteFetch(
		CollectionPosters.query(slug),
	);
	return (
		<P className="text-sm text-slate-300 dark:text-slate-300">
			{[
				t("show.titleCount", {
					count: items.length,
					more: hasNextPage ? "+" : "",
				}),
				years,
			]
				.filter((x) => x)
				.join(" · ")}
		</P>
	);
};
