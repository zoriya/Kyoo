import ArrowDownward from "@material-symbols/svg-400/rounded/arrow_downward.svg";
import ArrowUpward from "@material-symbols/svg-400/rounded/arrow_upward.svg";
import CloseIcon from "@material-symbols/svg-400/rounded/close.svg";
import Collection from "@material-symbols/svg-400/rounded/collections_bookmark.svg";
import FilterList from "@material-symbols/svg-400/rounded/filter_list.svg";
import Movie from "@material-symbols/svg-400/rounded/movie.svg";
import Person from "@material-symbols/svg-400/rounded/person.svg";
import Sort from "@material-symbols/svg-400/rounded/sort.svg";
import TheaterComedy from "@material-symbols/svg-400/rounded/theater_comedy.svg";
import TV from "@material-symbols/svg-400/rounded/tv.svg";
import All from "@material-symbols/svg-400/rounded/view_headline.svg";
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
import { Genre, Staff, Studio } from "~/models";
import {
	Checkbox,
	ComboBox,
	HR,
	Icon,
	IconButton,
	Menu,
	P,
	PressableFeedback,
	Radio,
	tooltip,
} from "~/primitives";
import { cn } from "~/utils";
import { availableSorts, type SortBy, type SortOrd } from "./types";

const Trigger = ({
	icon,
	text,
	ricon,
	className,
	...props
}: {
	icon: ComponentType<SvgProps>;
	text: string;
	ricon?: ComponentType<SvgProps>;
} & PressableProps) => {
	return (
		<PressableFeedback
			className={cn(
				"group h-10 flex-row items-center overflow-hidden rounded-full px-3 outline-0",
				"highlighted:bg-accent",
				"tv:h-11 tv:bg-slate-50/12 tv:pr-4 tv:pl-2.5 tv:highlighted:scale-105 tv:highlighted:bg-accent",
				className,
			)}
			{...props}
		>
			<Icon
				icon={icon}
				className="mx-1 tv:fill-slate-200 tv:dark:fill-slate-200 group-highlighted:fill-slate-200"
			/>
			<P className="tv:font-headers tv:font-semibold tv:text-slate-200 tv:dark:text-slate-200 group-highlighted:text-slate-200">
				{text}
			</P>
			{ricon && (
				<Icon
					icon={ricon}
					className="ml-1 h-4 w-4 tv:fill-slate-200 tv:dark:fill-slate-200 group-highlighted:fill-slate-200"
				/>
			)}
		</PressableFeedback>
	);
};

const SortTrigger = ({
	sortBy,
	sortOrd,
	...props
}: {
	sortBy: SortBy;
	sortOrd: SortOrd;
	ref?: Ref<ViewInstance>;
} & PressableProps) => {
	const { t } = useTranslation();
	return (
		<Trigger
			icon={Sort}
			text={t(`browse.sortkey.${sortBy}`)}
			ricon={sortOrd === "asc" ? ArrowUpward : ArrowDownward}
			{...tooltip(t("browse.sortby-tt"))}
			{...props}
		/>
	);
};

const MediaTypeIcons = {
	all: All,
	movie: Movie,
	serie: TV,
	collection: Collection,
};

const MediaTypeTrigger = ({
	mediaType,
	...props
}: PressableProps & { mediaType: keyof typeof MediaTypeIcons }) => {
	const { t } = useTranslation();

	return (
		<Trigger
			icon={MediaTypeIcons[mediaType] ?? FilterList}
			text={t(
				mediaType !== "all"
					? `browse.mediatypekey.${mediaType}`
					: "browse.mediatypelabel",
			)}
			{...tooltip(t("browse.mediatype-tt"))}
			{...props}
		/>
	);
};

const FilterTrigger = ({
	label,
	values,
	count,
	icon,
	...props
}: {
	label: string;
	values: string[];
	count?: number;
	icon?: ComponentType<SvgProps>;
} & PressableProps) => {
	const total = count ?? values.length;
	const rest = values.length ? total - 1 : total;
	return (
		<Trigger
			icon={icon ?? FilterList}
			text={`${values[0] ?? label}${rest > 0 ? ` +${rest}` : ""}`}
			{...props}
		/>
	);
};

// filters only store slugs, fetch the first one to display its real name
const ResourceTrigger = ({
	path,
	schema,
	slugs,
	...props
}: {
	path: string;
	schema: QuerySchema<{ name: string }>;
	slugs: string[];
	label: string;
	icon?: ComponentType<SvgProps>;
} & PressableProps) => {
	const { data } = useDLE(
		{
			path: ["api", path, slugs[0]],
			schema,
			enabled: slugs.length > 0,
		},
		{ returnError: true },
	);
	return (
		<FilterTrigger
			values={
				slugs.length ? [data?.name ?? slugs[0], ...slugs.slice(1)] : slugs
			}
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
});

export const BrowseSettings = ({
	sortBy,
	sortOrd,
	setSort,
	filter,
	setFilter,
	sortRef,
	className,
}: {
	sortBy: SortBy;
	sortOrd: SortOrd;
	setSort: (sort: SortBy, ord: SortOrd) => void;
	filter: string;
	setFilter: (filter: string) => void;
	sortRef?: Ref<ViewInstance>;
	className?: string;
}) => {
	const { t } = useTranslation();
	const { mediaType, includedGenres, excludedGenres, studioSlugs, staffSlugs } =
		parseFilter(filter);

	const applyFilters = ({
		kind,
		nextIncludedGenres,
		nextExcludedGenres,
		nextStudios,
		nextStaff,
	}: {
		kind?: string;
		nextIncludedGenres?: string[];
		nextExcludedGenres?: string[];
		nextStudios?: string[];
		nextStaff?: string[];
	}) => {
		const clauses: string[] = [];
		// ??= is forbidden by react-compiler (/shrug)
		kind = kind ?? mediaType;
		nextIncludedGenres = nextIncludedGenres ?? includedGenres;
		nextExcludedGenres = nextExcludedGenres ?? excludedGenres;
		nextStudios = nextStudios ?? studioSlugs;
		nextStaff = nextStaff ?? staffSlugs;

		if (kind !== "all") clauses.push(`kind eq ${kind}`);
		for (const studio of nextStudios) clauses.push(`studios has ${studio}`);
		for (const person of nextStaff) clauses.push(`staff has ${person}`);
		for (const genre of nextIncludedGenres) clauses.push(`genres has ${genre}`);
		for (const genre of nextExcludedGenres)
			clauses.push(`not genres has ${genre}`);
		setFilter(clauses.join(" and "));
	};

	return (
		<View className={className}>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={Platform.OS === "web"}
				contentContainerClassName="items-center gap-2 p-2 tv:px-10"
			>
				{filter !== "" && (
					<IconButton
						icon={CloseIcon}
						onPress={() => setFilter("")}
						{...tooltip(t("browse.clear-filters"))}
					/>
				)}
				<Menu
					Trigger={SortTrigger}
					sortBy={sortBy}
					sortOrd={sortOrd}
					ref={sortRef}
					title={t("browse.sortby-tt")}
				>
					{() => (
						<>
							{availableSorts.map((x) => (
								<Radio
									key={x}
									label={t(`browse.sortkey.${x}`)}
									selected={sortBy === x}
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
							<View className="mx-6 mb-4 flex-row overflow-hidden rounded-full border border-outline">
								{(sortBy === "name"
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
											] as const)
								).map(([x, label], i) => (
									<PressableFeedback
										key={x}
										role="radio"
										aria-checked={sortOrd === x}
										onPress={() => setSort(sortBy, x)}
										className={cn(
											"h-11 flex-1 items-center justify-center outline-0 highlighted:bg-slate-400/15",
											i > 0 && "border-l border-outline",
											sortOrd === x &&
												"bg-selected highlighted:bg-selected-highlight",
										)}
									>
										<P
											className={cn(
												"text-sm",
												sortOrd === x && "text-accent dark:text-purple-200",
											)}
										>
											{t(`browse.sortord.${label}`)}
										</P>
									</PressableFeedback>
								))}
							</View>
						</>
					)}
				</Menu>
				<HR orientation="vertical" className="mx-1 my-0 h-6" />
				<View className="flex-row gap-3">
					<Menu
						Trigger={MediaTypeTrigger}
						mediaType={mediaType as keyof typeof MediaTypeIcons}
						title={t("browse.mediatypelabel")}
					>
						{() => (
							<>
								{Object.keys(MediaTypeIcons).map((x) => (
									<Menu.Item
										key={x}
										label={t(
											`browse.mediatypekey.${x as keyof typeof MediaTypeIcons}`,
										)}
										selected={mediaType === x}
										icon={MediaTypeIcons[x as keyof typeof MediaTypeIcons]}
										onSelect={() => applyFilters({ kind: x })}
									/>
								))}
							</>
						)}
					</Menu>
					<Menu
						Trigger={(props: PressableProps) => (
							<FilterTrigger
								label={t("show.genre")}
								values={includedGenres.map((x) => t(`genres.${x}`))}
								count={includedGenres.length + excludedGenres.length}
								icon={TheaterComedy}
								{...props}
							/>
						)}
						title={t("show.genre")}
					>
						{() => (
							<>
								{Genre.options.map((genre) => {
									const isIncluded = includedGenres.includes(genre);
									const isExcluded = excludedGenres.includes(genre);
									return (
										<Menu.Item
											key={genre}
											label={t(`genres.${genre}`)}
											left={
												<Checkbox
													checked={isExcluded ? "excluded" : isIncluded}
												/>
											}
											closeOnSelect={false}
											onSelect={() => {
												let nextIncluded = includedGenres;
												let nextExcluded = excludedGenres;
												if (isIncluded) {
													// include -> exclude
													nextIncluded = nextIncluded.filter(
														(g) => g !== genre,
													);
													nextExcluded = [...nextExcluded, genre];
												} else if (isExcluded) {
													// exclude -> neutral
													nextExcluded = nextExcluded.filter(
														(g) => g !== genre,
													);
												} else {
													// neutral -> include
													nextIncluded = [...nextIncluded, genre];
												}
												applyFilters({
													nextIncludedGenres: nextIncluded,
													nextExcludedGenres: nextExcluded,
												});
											}}
										/>
									);
								})}
							</>
						)}
					</Menu>
					<ComboBox
						multiple
						label={t("show.studios")}
						searchPlaceholder={t("navbar.search")}
						Trigger={(props) => (
							<ResourceTrigger
								path="studios"
								schema={Studio}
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
							applyFilters({ nextStudios: items.map((item) => item.slug) })
						}
					/>
					<ComboBox
						multiple
						label={t("show.staff")}
						searchPlaceholder={t("navbar.search")}
						Trigger={(props) => (
							<ResourceTrigger
								path="staff"
								schema={Staff}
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
							applyFilters({ nextStaff: items.map((item) => item.slug) })
						}
					/>
				</View>
			</ScrollView>
		</View>
	);
};
