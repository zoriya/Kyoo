import { ErrorBoundary } from "@data-client/react";
import { Union } from "@data-client/rest";
import MenuIcon from "@material-symbols/svg-400/rounded/menu-fill.svg";
import MoreVert from "@material-symbols/svg-400/rounded/more_vert.svg";
import { useRouter } from "expo-router";
import { Suspense } from "react";

import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { z } from "zod/v4";
import { watchListIcon } from "~/components/items/watchlist-info";
import { type QueryIdentifier, useInfiniteFetch, useMutation } from "~/data";
import { Entry, Episode, MovieEntry, Season, Special } from "~/models";

import {
	FocusGroup,
	H2,
	IconButton,
	Menu,
	P,
	Skeleton,
	tooltip,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { cn } from "~/utils";

const SeasonItems = ({ serieSlug }: { serieSlug: string }) => {
	const { t } = useTranslation();
	const router = useRouter();
	const { items } = useInfiniteFetch(SeasonHeader.query(serieSlug));

	return items.map((x) => (
		<Menu.Item
			key={x.seasonNumber}
			label={`${x.seasonNumber}: ${
				x.name ?? t("show.season", { number: x.seasonNumber })
			} (${x.entriesCount})`}
			onSelect={() => router.setParams({ season: x.seasonNumber })}
		/>
	));
};

const SeasonItemsError = () => {
	const { t } = useTranslation();
	return <Menu.Item label={t("errors.unknown")} onSelect={() => {}} disabled />;
};

export const SeasonHeader = ({
	serieSlug,
	seasonNumber,
	name,
	className,
	...props
}: {
	serieSlug: string;
	seasonNumber: number;
	name: string | null;
	className?: string;
}) => {
	const { t } = useTranslation();
	const account = useAccount();

	const markAsSeen = useMutation(() => ({
		method: "POST",
		path: ["api", "series", serieSlug, "seasons", `${seasonNumber}`, "history"],
		invalidate: { path: ["api", "series", serieSlug], nested: true },
	}));

	return (
		<FocusGroup
			autoFocus
			focusable
			scrollSnapAlign="center"
			id={`season-${seasonNumber}`}
			className={cn("m-1 w-full flex-1 flex-row", className)}
			{...props}
		>
			<P className="mx-1 w-16 shrink-0 text-center text-2xl text-accent">
				{seasonNumber}
			</P>
			<H2 className="mx-1 flex-1 text-2xl">
				{name ?? t("show.season", { number: seasonNumber })}
			</H2>
			<Menu Trigger={IconButton} icon={MoreVert} {...tooltip(t("misc.more"))}>
				{() => (
					<>
						{account && (
							<Menu.Item
								label={t("show.watchlistMark.completed")}
								icon={watchListIcon("completed")}
								onSelect={() => {
									if (markAsSeen.isPending) return;
									markAsSeen.mutate();
								}}
							/>
						)}
					</>
				)}
			</Menu>
			<Menu
				Trigger={IconButton}
				icon={MenuIcon}
				{...tooltip(t("show.jumpToSeason"))}
			>
				{() => (
					<ErrorBoundary fallbackComponent={SeasonItemsError}>
						<Suspense
							fallback={
								<Menu.Item
									label={t("misc.loading")}
									onSelect={() => {}}
									disabled
								/>
							}
						>
							<SeasonItems serieSlug={serieSlug} />
						</Suspense>
					</ErrorBoundary>
				)}
			</Menu>
		</FocusGroup>
	);
};

SeasonHeader.Loader = ({ className, ...props }: { className?: string }) => {
	return (
		<View className={cn("m-1 flex-row items-center", className)} {...props}>
			<View className="flex-1 flex-row items-center">
				<Skeleton variant="custom" className="mx-1 h-6 w-8 shrink-0" />
				<Skeleton className="mx-2 h-8 w-1/5" />
			</View>
			<IconButton icon={MenuIcon} disabled />
		</View>
	);
};

SeasonHeader.query = (slug: string): QueryIdentifier<Season> => ({
	schema: Season,
	path: ["api", "series", slug, "seasons"],
	params: {
		// I don't wanna deal with pagination, no series has more than 100 seasons anyways, right?
		limit: 100,
	},
	infinite: true,
});

export const EntryOrSeason = Object.assign(
	new Union({ ...Entry.schema, season: Season }, "kind"),
	{
		parser: z.discriminatedUnion("kind", [
			Episode.parser,
			MovieEntry.parser,
			Special.parser,
			Season.parser,
		]),
	},
);
export type EntryOrSeason = Entry | Season;
