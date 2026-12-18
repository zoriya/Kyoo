import NorthEast from "@material-symbols/svg-400/rounded/north_east.svg";
import { Children, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Collection, Movie, Serie } from "~/models";
import type { Metadata } from "~/models/utils/metadata";
import {
	A,
	capitalize,
	H2,
	Icon,
	Link,
	P,
	Popup,
	PressableFeedback,
} from "~/primitives";
import { cn, displayRuntime } from "~/utils";
import { WaveSection } from "./wave";

export const ExternalIdChip = ({
	name,
	items,
}: {
	name: string;
	items: Metadata[string];
}) => {
	const [open, setOpen] = useState(false);

	const withLinks = items.filter((x) => x.link);
	if (withLinks.length === 0) return null;

	return (
		<>
			<Link
				href={withLinks.length === 1 ? withLinks[0].link : null}
				onPress={withLinks.length > 1 ? () => setOpen(true) : undefined}
				className="flex-row items-center gap-1.5 rounded-lg bg-outline px-3 py-1.5 outline-0 highlighted:bg-selected-highlight"
			>
				<P className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
					{capitalize(name)}
				</P>
				<Icon icon={NorthEast} className="h-3 w-3" />
			</Link>
			{open && (
				<Popup
					title={capitalize(name)}
					close={() => setOpen(false)}
					containerClassName="max-w-md"
					className="px-3 pt-0 pb-3"
				>
					{withLinks
						.sort((a, b) =>
							(a.label ?? a.link!).localeCompare(b.label ?? b.link!),
						)
						.map((x) => (
							<Link
								key={x.dataId}
								href={x.link!}
								className="flex-row items-center gap-3 rounded-lg px-3 py-2.5 outline-0 highlighted:bg-card"
							>
								<P className="min-w-0 flex-1 text-sm text-slate-800 dark:text-slate-200">
									{x.label ?? x.link}
								</P>
								<Icon icon={NorthEast} className="h-4 w-4 shrink-0" />
							</Link>
						))}
				</Popup>
			)}
		</>
	);
};

const Item = ({ href, children }: { href: string; children: string }) => {
	return (
		<A
			href={href}
			textClassName="text-sm leading-7 text-slate-800 dark:text-slate-200"
		>
			{children}
		</A>
	);
};

const Field = ({
	name,
	stacked,
	chips,
	max = 4,
	className,
	children,
}: {
	name: string;
	stacked?: boolean;
	chips?: boolean;
	max?: number;
	className?: string;
	children: ReactNode;
}) => {
	const { t } = useTranslation();
	const [all, setAll] = useState(false);
	const items = Children.toArray(children);
	const shown = all || items.length <= max ? items : items.slice(0, max - 1);

	return (
		<View className={cn(stacked ? "gap-2.5" : "flex-row gap-3.5", className)}>
			<P
				className={cn(
					"text-slate-500 dark:text-slate-400",
					stacked
						? "text-xs font-semibold tracking-[.08em] uppercase"
						: "w-21 shrink-0 text-sm leading-7",
				)}
			>
				{name}
			</P>
			<View
				className={cn(
					"min-w-0 flex-1 flex-row flex-wrap items-baseline",
					chips && "gap-1.5",
				)}
			>
				{items.length === 0 && (
					<P className="text-sm leading-7 text-slate-500 dark:text-slate-400">
						{t("show.none-available")}
					</P>
				)}
				{shown.map((x, i) =>
					chips ? (
						x
					) : (
						<View key={i} className="flex-row items-baseline">
							{x}
							{i < shown.length - 1 && (
								<P className="text-sm leading-7 text-slate-400 dark:text-slate-600">
									{" · "}
								</P>
							)}
						</View>
					),
				)}
				{items.length > max && (
					<PressableFeedback
						onPress={() => setAll(!all)}
						className="ml-2 outline-0"
					>
						<P className="text-[13px] font-semibold text-accent dark:text-purple-300 highlighted:underline">
							{all
								? t("misc.less")
								: t("misc.andMore", { count: items.length - shown.length })}
						</P>
					</PressableFeedback>
				)}
			</View>
		</View>
	);
};

export const About = ({ data }: { data: Movie | Serie | Collection }) => {
	const { t } = useTranslation();

	return (
		<View className="gap-5 md:gap-x-12 lg:flex-row lg:flex-wrap">
			<H2 className="w-full text-[22px] font-bold text-slate-900 md:text-[26px] dark:text-white">
				{t("show.about")}
			</H2>
			<View className="gap-3 lg:min-w-70 lg:flex-1">
				<Field
					name={data.kind === "movie" ? t("show.released") : t("show.aired")}
				>
					{(data.kind === "movie" ? data.airDate : data.startAir) && (
						<P className="text-sm text-slate-800 dark:text-slate-200">
							{(data.kind === "movie"
								? [data.airDate]
								: [data.startAir, data.endAir]
							)
								.filter((x) => x)
								// @ts-expect-error Source https://www.i18next.com/translation-function/formatting#datetime
								.map((x) => t("{{val, datetime}}", { val: x }))
								.join(" – ")}
						</P>
					)}
				</Field>
				{data.kind === "movie" && (
					<Field name={t("show.runtime")}>
						{data.runtime && (
							<P className="text-sm leading-7 text-slate-800 dark:text-slate-200">
								{displayRuntime(data.runtime)}
							</P>
						)}
					</Field>
				)}
				{data.kind === "serie" && (
					<Field name={t("show.status")}>
						<P className="text-sm leading-7 text-slate-800 dark:text-slate-200">
							{t(`show.statusKind.${data.status}`)}
						</P>
					</Field>
				)}
				<Field name={t("show.genre")}>
					{data.genres.map((x) => (
						<Item key={x} href={`/browse?filter=genres has ${x}`}>
							{t(`genres.${x}`)}
						</Item>
					))}
				</Field>
				{data.kind !== "collection" && (
					<Field name={t("show.studios")}>
						{data.studios?.map((x) => (
							<Item key={x.id} href={`/browse?filter=studios has ${x.slug}`}>
								{x.name}
							</Item>
						))}
					</Field>
				)}
			</View>
			<Field
				name={t("show.tags")}
				stacked
				max={10}
				className="lg:min-w-70 lg:flex-1"
			>
				{data.tags.map((x) => (
					<Item key={x} href={`/browse?q=${x}`}>
						{capitalize(x)}
					</Item>
				))}
			</Field>
			<Field
				name={t("show.links")}
				stacked
				chips
				className="lg:min-w-70 lg:flex-1"
			>
				{Object.entries(data.externalId)
					.filter(([, items]) => items.some((x) => x.link))
					.map(([name, items]) => (
						<ExternalIdChip key={name} name={name} items={items} />
					))}
			</Field>
		</View>
	);
};

export const Footer = ({
	data,
	staff,
}: {
	data: Movie | Serie | Collection;
	staff?: ReactNode;
}) => {
	const insets = useSafeAreaInsets();

	return (
		<View>
			{staff && (
				<WaveSection className="bg-card" waveClassName="fill-card">
					{staff}
				</WaveSection>
			)}
			<View className={staff ? "bg-card" : undefined}>
				<WaveSection
					flip={!!staff}
					className="bg-elevated"
					waveClassName="fill-elevated"
				>
					<View className="w-full max-w-7xl self-center px-4 pt-2 pb-12 md:px-10 md:pb-18">
						<About data={data} />
					</View>
					<View style={{ height: insets.bottom }} />
				</WaveSection>
			</View>
		</View>
	);
};
