import { useState } from "react";
import { Platform, View } from "react-native";
import type { Layout } from "~/data";
import type { KImage, WatchStatusV } from "~/models";
import {
	Heading,
	ImageBackground,
	Link,
	P,
	Poster,
	PosterBackground,
	rem,
	Skeleton,
	useHighlighted,
} from "~/primitives";
import { DownloadedBadge } from "~/ui/downloads/button";
import { cn } from "~/utils";
import { ShowContext } from "./context-menus";
import { ItemWatchStatus } from "./item-helpers";

export const ItemList = ({
	id,
	href,
	slug,
	kind,
	name,
	subtitle,
	banner,
	poster,
	watchStatus,
	availableCount,
	seenCount,
	className,
	...props
}: {
	id: string;
	href: string;
	slug: string;
	kind: "movie" | "serie" | "collection";
	name: string;
	subtitle: string | null;
	poster: KImage | null;
	banner: KImage | null;
	watchStatus: WatchStatusV | null;
	availableCount?: number | null;
	seenCount?: number | null;
	className?: string;
	scrollSnapAlign?: "start" | "center" | "end";
}) => {
	const [moreOpened, setMoreOpened] = useState(false);
	const [highlighted, highlight] = useHighlighted();

	return (
		<Link
			href={moreOpened ? undefined : href}
			onLongPress={() => setMoreOpened(true)}
			{...highlight}
			className={cn(
				"group m-1 mx-2 h-80 overflow-hidden rounded",
				"ring-accent outline-0 focus-within:ring-3 highlighted:ring-3",
				className,
			)}
			{...props}
		>
			<ImageBackground
				src={banner}
				quality="medium"
				className="h-full w-full flex-row items-center justify-evenly"
			>
				<View className="absolute inset-0 bg-linear-to-b from-transparent to-slate-950/70" />
				<View className="w-1/2 lg:w-1/3">
					<View className="flex-row justify-center">
						<Heading
							className={cn(
								"text-center text-3xl text-slate-200 uppercase",
								"group-highlighted:underline",
							)}
						>
							{name}
						</Heading>
						{/* the menu is in the layout flow, mounting it on hover shifts the text on web */}
						{(Platform.OS === "web" || highlighted || moreOpened) && (
							<ShowContext
								id={id}
								kind={kind}
								slug={slug}
								name={name}
								isOpen={moreOpened}
								setOpen={setMoreOpened}
								className={cn(
									"ml-4",
									"bg-gray-800/70 highlighted:bg-gray-800",
									"opacity-0 focus-visible:opacity-100 native:hidden group-highlighted:opacity-100",
									moreOpened && "opacity-100",
								)}
								iconClassName="fill-slate-200 dark:fill-slate-200"
							/>
						)}
					</View>
					{subtitle && (
						<P className="mr-8 text-center text-slate-400">{subtitle}</P>
					)}
				</View>
				<PosterBackground
					src={poster}
					alt=""
					quality="low"
					className="h-4/5 ring-accent group-highlighted:ring-4"
				>
					<ItemWatchStatus
						watchStatus={watchStatus}
						availableCount={availableCount}
						seenCount={seenCount}
					/>
					<DownloadedBadge showId={id} className="right-0 bottom-0 m-1.5" />
				</PosterBackground>
			</ImageBackground>
		</Link>
	);
};

ItemList.Loader = (props: object) => {
	return (
		<View
			className="h-80 flex-row items-center justify-evenly overflow-hidden rounded bg-slate-800"
			{...props}
		>
			<View className="w-1/2 justify-center lg:w-1/3">
				<Skeleton className="h-8" />
				<Skeleton className="w-2/5" />
			</View>
			<Poster.Loader className="h-4/5" />
		</View>
	);
};

ItemList.layout = {
	numColumns: 1,
	size: rem(80),
	layout: "vertical",
	gap: rem(2),
} satisfies Layout;
