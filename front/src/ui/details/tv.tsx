import PlayArrow from "@material-symbols/svg-400/rounded/play_arrow-fill.svg";
import Theaters from "@material-symbols/svg-400/rounded/theaters-fill.svg";
import type { TFunction } from "i18next";
import { type ComponentProps, useState } from "react";
import { useTranslation } from "react-i18next";
import { type PressableProps, View } from "react-native";
import { entryDisplayNumber } from "~/components/entries";
import {
	EntrySelect,
	type EntrySelectEntry,
} from "~/components/entries/select";
import { ShowContext } from "~/components/items/context-menus";
import { WatchListInfo } from "~/components/items/watchlist-info";
import { Rating } from "~/components/rating";
import { useDLE } from "~/data";
import type { Show } from "~/models";
import { type PreferOriginal, showImages } from "~/models/utils/images";
import { Button, FocusGroup, Link, P } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { HeroDetails, type HeroItem, HeroTitle } from "~/ui/home/hero-details";
import { useSetting } from "~/ui/settings/base";
import { TvHero, useSetHero } from "~/ui/tv-hero";
import { displayRuntime, getDisplayDate } from "~/utils";
import { Header } from "./header";

const metaLine = (show: Show, t: TFunction) =>
	[
		getDisplayDate(show)?.replace(" - ", " – "),
		show.kind === "movie" && displayRuntime(show.runtime),
		show.kind !== "collection" &&
			show.genres
				.slice(0, 3)
				.map((x) => t(`genres.${x}`))
				.join(", "),
	]
		.filter((x) => x)
		.join(" · ");

const detailsHero = (
	show: Show,
	preferOriginal: PreferOriginal,
	t: TFunction,
): HeroItem => {
	const images = showImages(show, preferOriginal);
	return {
		id: show.id,
		name: show.name,
		logo: images.logo,
		thumbnail: show.backdrop ?? images.thumbnail,
		subtitle: metaLine(show, t),
		tagline: null,
		description: show.description,
	};
};

const Meta = ({ show }: { show: Show }) => {
	const { t } = useTranslation();
	return (
		<View className="mt-3.5 flex-row items-center">
			<P
				numberOfLines={1}
				className="shrink font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
			>
				{metaLine(show, t)}
				{Object.keys(show.rating).length > 0 && " · "}
			</P>
			{Object.keys(show.rating).length > 0 && (
				<Rating
					rating={show.rating}
					textClassName="font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
					iconClassName="h-4.5 w-4.5 fill-slate-100 dark:fill-slate-100"
				/>
			)}
		</View>
	);
};

const HeroButton = <AsProps = PressableProps>(
	props: ComponentProps<typeof Button<AsProps>>,
) => (
	<Button
		className="border-0 bg-slate-50/15 py-2 pr-5 pl-3 highlighted:scale-105 highlighted:shadow-lg highlighted:shadow-black/45"
		textClassName="text-slate-200 dark:text-slate-200"
		iconClassName="fill-slate-200 dark:fill-slate-200"
		{...props}
	/>
);

const DetailsHeader = ({
	show,
	item,
	playHref,
}: {
	show: Show;
	item: HeroItem;
	playHref: string | null;
}) => {
	const { t } = useTranslation();
	const setHero = useSetHero();
	const account = useAccount();
	const [selected, setSelected] = useState<EntrySelectEntry | null>(null);
	const onFocus = () => setHero(item, { header: true });

	const entry =
		show.kind === "serie" ? (show.nextEntry ?? show.firstEntry) : null;
	const videos =
		show.kind === "movie"
			? show.videos
			: show.kind === "serie" && entry?.videos;
	const watchStatus = show.kind !== "collection" ? show.watchStatus : null;
	const playText = entry
		? t(watchStatus ? "show.continue" : "show.playEntry", {
				entry:
					entry.kind === "episode" ? entryDisplayNumber(entry) : entry.name,
			})
		: t("show.play");

	return (
		<View>
			<HeroTitle
				key={item.id}
				name={item.name}
				logo={item.logo}
				logoClassName="absolute bottom-0 left-0 h-35 w-130"
				nameClassName="absolute inset-x-0 bottom-0"
				textClassName="text-6xl"
			/>
			<Meta show={show} />
			<P
				numberOfLines={2}
				className="mt-2 text-xl text-slate-300 dark:text-slate-300"
			>
				{item.description}
			</P>
			<FocusGroup autoFocus trapFocusRight className="mt-5 flex-row gap-3">
				{playHref && videos && videos.length > 1 && (
					<HeroButton
						onPress={() =>
							setSelected({
								displayNumber: entry ? entryDisplayNumber(entry) : "",
								name: entry?.name ?? show.name,
								videos,
							})
						}
						icon={PlayArrow}
						text={playText}
						hasTVPreferredFocus
						onFocus={onFocus}
					/>
				)}
				{playHref && !(videos && videos.length > 1) && (
					<HeroButton
						as={Link}
						href={playHref}
						icon={PlayArrow}
						text={playText}
						hasTVPreferredFocus
						onFocus={onFocus}
					/>
				)}
				{show.kind !== "collection" && show.trailerUrl && (
					<HeroButton
						as={Link}
						href={show.trailerUrl}
						icon={Theaters}
						text={t("show.trailer")}
						onFocus={onFocus}
					/>
				)}
				{show.kind !== "collection" && account && (
					<WatchListInfo
						id={show.id}
						kind={show.kind}
						slug={show.slug}
						status={watchStatus?.status ?? null}
						Trigger={HeroButton}
						text={t(`show.watchlistStatus.${watchStatus?.status ?? null}`)}
						onFocus={onFocus}
					/>
				)}
				{(account?.isAdmin ||
					(show.kind === "movie" && show.videos?.length === 1)) && (
					<ShowContext
						id={show.id}
						kind={show.kind}
						slug={show.slug}
						name={show.name}
						videoSlug={
							show.kind === "movie" && show.videos?.length === 1
								? show.videos[0].slug
								: null
						}
						status={watchStatus?.status ?? null}
						showWatchlist={false}
						horizontal
						onFocus={onFocus}
						className="bg-slate-50/15 p-2.5 highlighted:scale-105 highlighted:bg-accent highlighted:shadow-lg highlighted:shadow-black/45"
						iconClassName="fill-slate-200 dark:fill-slate-200"
					/>
				)}
			</FocusGroup>
			<EntrySelect entry={selected} onClose={() => setSelected(null)} />
		</View>
	);
};

export const TvDetails = ({
	kind,
	slug,
}: {
	kind: Show["kind"];
	slug: string;
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const { data } = useDLE(Header.query(kind, slug));
	const item = data ? detailsHero(data, preferOriginal, t) : null;

	return (
		<TvHero
			rail={false}
			Item={HeroDetails}
			initial={item}
			headerClassName="h-130"
			header={
				data &&
				item && (
					<DetailsHeader
						show={data}
						item={item}
						playHref={data.kind !== "collection" ? data.playHref : null}
					/>
				)
			}
		>
			{null}
		</TvHero>
	);
};
