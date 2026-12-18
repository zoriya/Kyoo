import Bookmark from "@material-symbols/svg-400/rounded/bookmark.svg";
import Check from "@material-symbols/svg-400/rounded/check.svg";
import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down.svg";
import Movie from "@material-symbols/svg-400/rounded/movie.svg";
import Person from "@material-symbols/svg-400/rounded/person.svg";
import Sort from "@material-symbols/svg-400/rounded/sort.svg";
import TheaterComedy from "@material-symbols/svg-400/rounded/theater_comedy.svg";
import TV from "@material-symbols/svg-400/rounded/tv.svg";
import type { ComponentType, Ref } from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	type PressableProps,
	ScrollView,
	View,
	type ViewInstance,
} from "react-native";
import type { SvgProps } from "react-native-svg";
import { type QuerySchema, useDLE } from "~/data";
import { Genre, Staff, Studio, WatchStatusV } from "~/models";
import {
	Checkbox,
	ComboBox,
	Icon,
	Menu,
	P,
	PressableFeedback,
	Segmented,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { cn } from "~/utils";
import { availableSorts, type SortBy, type SortOrd } from "./types";

const Trigger = ({
	icon,
	text,
	values = [],
	active,
	className,
	...props
}: {
	icon: ComponentType<SvgProps>;
	text: string;
	// the selected values, shown as "first +n" instead of the text
	values?: string[];
	active?: boolean;
} & PressableProps) => {
	const isActive = active ?? values.length > 0;

	return (
		<PressableFeedback
			className={cn(
				"group h-10 flex-row items-center gap-2 overflow-hidden rounded-full border pr-3 pl-3.5 outline-0",
				"ring-highlight transition-colors focus-visible:ring-3",
				isActive
					? "border-accent bg-selected highlighted:bg-selected-highlight"
					: "border-transparent bg-white/60 dark:border-outline dark:bg-transparent highlighted:bg-white dark:highlighted:bg-slate-500/15",
				"tv:h-11 tv:border-0 tv:bg-slate-50/12 tv:pr-4 tv:pl-2.5 tv:highlighted:scale-105 tv:highlighted:bg-accent",
				className,
			)}
			{...props}
		>
			<Icon
				icon={icon}
				className={cn(
					"h-4.5 w-4.5 tv:fill-slate-200 tv:dark:fill-slate-200",
					isActive && "fill-accent dark:fill-purple-300",
				)}
			/>
			<P
				numberOfLines={1}
				className={cn(
					"max-w-60 text-sm font-medium text-slate-800 dark:text-slate-200 tv:font-headers tv:text-base tv:font-semibold tv:text-slate-200 tv:dark:text-slate-200",
					isActive && "text-slate-900 dark:text-slate-50",
				)}
			>
				{values.length
					? `${values[0]}${values.length > 1 ? ` +${values.length - 1}` : ""}`
					: text}
			</P>
			<Icon icon={ExpandMore} className="h-4 w-4 tv:hidden" />
		</PressableFeedback>
	);
};

const mediaTypes = ["all", "movie", "serie", "collection"] as const;

const sortOrds = (sortBy: SortBy) =>
	sortBy === "name"
		? ([
				["asc", "az"],
				["desc", "za"],
			] as const)
		: sortBy === "rating"
			? ([
					["desc", "highest"],
					["asc", "lowest"],
				] as const)
			: ([
					["asc", "oldest"],
					["desc", "newest"],
				] as const);

// filters only store slugs, fetch them to display their real name
const useName = (
	path: string,
	schema: QuerySchema<{ name: string }>,
	slug: string | undefined,
) => {
	const { data } = useDLE(
		{ path: ["api", path, slug ?? ""], schema, enabled: !!slug },
		{ returnError: true },
	);
	return data?.name ?? slug;
};

const resources = {
	studios: Studio,
	staff: Staff,
};

const ResourceTrigger = ({
	path,
	slugs,
	label,
	...props
}: {
	path: keyof typeof resources;
	slugs: string[];
	label: string;
	icon: ComponentType<SvgProps>;
} & PressableProps) => {
	const first = useName(path, resources[path], slugs[0]);
	return (
		<Trigger
			text={label}
			values={slugs.map((x, i) => (i === 0 ? first! : x))}
			{...props}
		/>
	);
};

const parseFilterValues = (filter: string, pattern: RegExp) =>
	Array.from(filter.matchAll(pattern)).map((x) => x[1]);

export const parseFilter = (filter: string) => ({
	mediaType: /kind eq (\w+)/.exec(filter)?.[1] ?? "all",
	includedGenres: parseFilterValues(
		filter,
		/(?<!not )genres (?:has|eq) ([a-z-]+)/g,
	) as Genre[],
	excludedGenres: parseFilterValues(
		filter,
		/not genres (?:has|eq) ([a-z-]+)/g,
	) as Genre[],
	studioSlugs: parseFilterValues(filter, /studios (?:has|eq) ([a-z0-9-]+)/g),
	staffSlugs: parseFilterValues(filter, /staff (?:has|eq) ([a-z0-9-]+)/g),
	watchStatus: parseFilterValues(
		filter,
		/watchStatus eq (\w+)/g,
	) as WatchStatusV[],
});
type Filter = ReturnType<typeof parseFilter>;

const buildFilter = (f: Filter) =>
	[
		f.mediaType !== "all" && `kind eq ${f.mediaType}`,
		...f.studioSlugs.map((x) => `studios has ${x}`),
		...f.staffSlugs.map((x) => `staff has ${x}`),
		...f.includedGenres.map((x) => `genres has ${x}`),
		...f.excludedGenres.map((x) => `not genres has ${x}`),
		f.watchStatus.length > 0 &&
			`(${f.watchStatus.map((x) => `watchStatus eq ${x}`).join(" or ")})`,
	]
		.filter((x) => x)
		.join(" and ");

export const BrowseSettings = ({
	sortBy,
	sortOrd,
	setSort,
	filter,
	setFilter,
	searching,
	sortRef,
	className,
}: {
	sortBy: SortBy;
	sortOrd: SortOrd;
	setSort: (sort: SortBy, ord: SortOrd) => void;
	filter: string;
	setFilter: (filter: string) => void;
	searching?: boolean;
	sortRef?: Ref<ViewInstance>;
	className?: string;
}) => {
	const { t } = useTranslation();
	const account = useAccount();
	const parsed = parseFilter(filter);
	const {
		mediaType,
		includedGenres,
		excludedGenres,
		studioSlugs,
		staffSlugs,
		watchStatus,
	} = parsed;
	const apply = (next: Partial<Filter>) =>
		setFilter(buildFilter({ ...parsed, ...next }));

	// the type collapses into a menu on phones & tvs, leaving room for the filters
	const wide = useBreakpointValue({ xs: false, md: !Platform.isTV });

	return (
		<View
			className={cn(
				"not-tv:z-10 not-tv:bg-card not-tv:pb-3 not-tv:shadow-lg not-tv:shadow-black/10 dark:not-tv:bg-background dark:not-tv:shadow-black/40",
				className,
			)}
		>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerClassName="grow items-center gap-2.5 px-3 pt-3 md:px-9 tv:px-10"
			>
				{wide ? (
					<Segmented
						options={mediaTypes.map((x) => ({
							label: t(`browse.mediatypekey.${x}`),
							value: x,
						}))}
						value={mediaType as "all"}
						setValue={(kind) => apply({ mediaType: kind })}
						className="bg-white/60 dark:bg-card"
					/>
				) : (
					<Menu
						Trigger={(props: PressableProps) => (
							<Trigger
								icon={Movie}
								text={t(`browse.mediatypekey.${mediaType as "all"}`)}
								active={mediaType !== "all"}
								{...props}
							/>
						)}
						title={t("browse.mediatypelabel")}
					>
						{mediaTypes.map((x) => (
							<Menu.Item
								key={x}
								label={t(`browse.mediatypekey.${x}`)}
								selected={mediaType === x}
								onSelect={() => apply({ mediaType: x })}
							/>
						))}
					</Menu>
				)}
				<Menu
					Trigger={(props: PressableProps) => (
						<Trigger
							icon={TheaterComedy}
							text={t("show.genre")}
							values={[
								...includedGenres.map((x) => t(`genres.${x}`)),
								...excludedGenres.map(
									(x) => `${t("browse.not")} ${t(`genres.${x}`)}`,
								),
							]}
							{...props}
						/>
					)}
					title={t("show.genre")}
				>
					{() =>
						Genre.options.map((genre) => {
							const isIncluded = includedGenres.includes(genre);
							const isExcluded = excludedGenres.includes(genre);
							return (
								<Menu.Item
									key={genre}
									label={t(`genres.${genre}`)}
									left={
										<Checkbox checked={isExcluded ? "excluded" : isIncluded} />
									}
									closeOnSelect={false}
									// include -> exclude -> neutral
									onSelect={() =>
										apply({
											includedGenres: isIncluded
												? includedGenres.filter((g) => g !== genre)
												: isExcluded
													? includedGenres
													: [...includedGenres, genre],
											excludedGenres: isIncluded
												? [...excludedGenres, genre]
												: excludedGenres.filter((g) => g !== genre),
										})
									}
								/>
							);
						})
					}
				</Menu>
				<ComboBox
					multiple
					label={t("show.studios")}
					searchPlaceholder={t("navbar.search")}
					Trigger={(props) => (
						<ResourceTrigger
							path="studios"
							slugs={studioSlugs}
							label={t("show.studios")}
							icon={TV}
							{...props}
						/>
					)}
					query={(search) => ({
						path: ["api", "studios"],
						schema: Studio,
						infinite: true,
						params: {
							query: search,
						},
					})}
					values={studioSlugs.map((x) => ({ slug: x, name: x }))}
					getKey={(studio) => studio.slug}
					getLabel={(studio) => studio.name}
					onValueChange={(items) =>
						apply({ studioSlugs: items.map((item) => item.slug) })
					}
				/>
				<ComboBox
					multiple
					label={t("show.staff")}
					searchPlaceholder={t("navbar.search")}
					Trigger={(props) => (
						<ResourceTrigger
							path="staff"
							slugs={staffSlugs}
							label={t("show.staff")}
							icon={Person}
							{...props}
						/>
					)}
					query={(search) => ({
						path: ["api", "staff"],
						schema: Staff,
						infinite: true,
						params: {
							query: search,
						},
					})}
					values={staffSlugs.map((x) => ({ slug: x, name: x }))}
					getKey={(member) => member.slug}
					getLabel={(member) => member.name}
					onValueChange={(items) =>
						apply({ staffSlugs: items.map((item) => item.slug) })
					}
				/>
				{account && (
					<Menu
						Trigger={(props: PressableProps) => (
							<Trigger
								icon={Bookmark}
								text={t("browse.watchStatus")}
								values={watchStatus.map((x) => t(`profile.statuses.${x}`))}
								{...props}
							/>
						)}
						title={t("browse.watchStatus")}
					>
						{WatchStatusV.map((x) => (
							<Menu.Item
								key={x}
								label={t(`profile.statuses.${x}`)}
								left={<Checkbox checked={watchStatus.includes(x)} />}
								closeOnSelect={false}
								onSelect={() =>
									apply({
										watchStatus: watchStatus.includes(x)
											? watchStatus.filter((s) => s !== x)
											: [...watchStatus, x],
									})
								}
							/>
						))}
					</Menu>
				)}
				<View className="flex-1" />
				<Menu
					Trigger={(props: PressableProps & { ref?: Ref<ViewInstance> }) => (
						<Trigger
							icon={Sort}
							text={
								searching
									? t("browse.sortkey.relevance")
									: `${t(`browse.sortkey.${sortBy}`)} · ${t(`browse.sortord.${sortOrds(sortBy).find(([x]) => x === sortOrd)![1]}`)}`
							}
							{...tooltip(t("browse.sortby-tt"))}
							{...props}
						/>
					)}
					ref={sortRef}
					title={t("browse.sortby-tt")}
				>
					{availableSorts.map((x) => (
						<Menu.Item
							key={x}
							label={t(`browse.sortkey.${x}`)}
							icon={sortBy === x ? Check : undefined}
							closeOnSelect={false}
							onSelect={() =>
								setSort(
									x,
									x === sortBy ? sortOrd : x === "name" ? "asc" : "desc",
								)
							}
						/>
					))}
					<P className="mx-6 mt-4 mb-2 text-sm font-medium">
						{t("browse.order")}
					</P>
					<View className="mx-6 mb-4">
						<Segmented
							options={sortOrds(sortBy).map(([x, label]) => ({
								label: t(`browse.sortord.${label}`),
								value: x,
							}))}
							value={sortOrd}
							setValue={(x) => setSort(sortBy, x)}
							outline
						/>
					</View>
				</Menu>
			</ScrollView>
		</View>
	);
};
