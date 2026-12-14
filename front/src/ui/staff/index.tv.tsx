import Person from "@material-symbols/svg-400/rounded/person-fill.svg";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import Animated from "react-native-reanimated";
import { ItemGrid } from "~/components/items";
import { InfiniteFetch, useDLE } from "~/data";
import type { KImage, Staff } from "~/models";
import { showImages } from "~/models/utils/images";
import { FocusGroup, Head, Icon, Image, P, Poster, rem } from "~/primitives";
import { CharacterCard } from "~/ui/details/staff";
import { type DetailsItem, detailsHero } from "~/ui/details/tv";
import { EmptyView } from "~/ui/empty-view";
import {
	HeroChip,
	HeroTitle,
	riseDescription,
	riseMeta,
	riseTitle,
} from "~/ui/home/hero-details";
import { useSetting } from "~/ui/settings/base";
import { fadeHeight, Leaving, TvHero, useSetHero } from "~/ui/tv-hero";
import { useQueryState } from "~/utils";
import { StaffHeader } from "./header";

type StaffItem = {
	id: string;
	thumbnail: KImage | null;
	person: { name: string; image: KImage | null };
	role: (DetailsItem & { as: string; face: KImage | null }) | null;
};

const StaffHeroItem = ({ person, role, id }: StaffItem) => {
	return (
		<>
			<View className="absolute top-10 left-10 h-14 w-150 flex-row items-center">
				{person.image ? (
					<Image
						src={person.image}
						quality="low"
						alt=""
						contentPosition={{ top: "20%", left: "50%" }}
						className="mr-3.5 h-14 w-14 rounded-full"
					/>
				) : (
					<View className="mr-3.5 h-14 w-14 items-center justify-center rounded-full bg-slate-50/15">
						<Icon icon={Person} className="fill-slate-50 dark:fill-slate-50" />
					</View>
				)}
				<P
					numberOfLines={1}
					className="flex-1 font-headers text-3xl font-bold text-slate-50 dark:text-slate-50"
				>
					{person.name}
				</P>
			</View>
			<Leaving
				items={role ? [{ key: id, item: role }] : []}
				className="absolute top-28 left-10 w-150"
			>
				{(role) => (
					<>
						<Animated.View style={riseTitle}>
							<HeroChip image={role.face} text={role.as} />
						</Animated.View>
						<Animated.View style={riseTitle} className="h-18 justify-end">
							<HeroTitle
								name={role.name}
								logo={role.logo}
								logoClassName="absolute bottom-0 left-0 h-18 w-75"
								nameClassName="absolute inset-x-0 bottom-0"
								textClassName="text-3xl"
							/>
						</Animated.View>
						{role.subtitle && (
							<Animated.View style={riseMeta}>
								<P
									numberOfLines={1}
									className="mt-1.5 font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
								>
									{role.subtitle}
								</P>
							</Animated.View>
						)}
						<Animated.View style={riseDescription}>
							<P
								numberOfLines={2}
								className="mt-2 text-xl text-slate-300 dark:text-slate-300"
							>
								{role.description}
							</P>
						</Animated.View>
					</>
				)}
			</Leaving>
		</>
	);
};

const PersonHeader = ({ staff, item }: { staff: Staff; item: StaffItem }) => {
	const { t } = useTranslation();
	const setHero = useSetHero<StaffItem>();

	return (
		<Pressable
			hasTVPreferredFocus
			onFocus={() => setHero(item, { header: true })}
			className="flex-row items-end"
		>
			<Poster
				src={staff.image}
				quality="medium"
				alt=""
				className="mr-6 w-36 rounded-lg"
			/>
			<View className="flex-1">
				{staff.occupations.length > 0 && (
					<HeroChip
						icon={Person}
						text={staff.occupations
							.map((x) => t(`show.staff-kind.${x}`))
							.join(" · ")}
					/>
				)}
				<P
					numberOfLines={2}
					className="font-headers text-6xl font-bold text-slate-50 dark:text-slate-50"
				>
					{staff.name}
				</P>
				{staff.latinName && staff.latinName !== staff.name && (
					<P
						numberOfLines={1}
						className="mt-1.5 font-headers text-lg font-semibold text-slate-100 dark:text-slate-100"
					>
						{staff.latinName}
					</P>
				)}
			</View>
		</Pressable>
	);
};

const Roles = ({
	slug,
	person,
}: {
	slug: string;
	person: StaffItem["person"];
}) => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const setHero = useSetHero<StaffItem>();

	return (
		<InfiniteFetch
			query={StaffHeader.rolesQuery(slug)}
			layout={ItemGrid.layout}
			extraData={preferOriginal}
			Render={({ item }) => (
				<View
					scrollSnapOffset={fadeHeight}
					collapsable={false}
					className="pb-4"
				>
					<CharacterCard
						href={`/${item.show!.kind}s/${item.show!.slug}`}
						name={item.show!.name}
						subtitle={
							item.character
								? t("show.staff-as", { character: item.character.name })
								: t(`show.staff-kind.${item.kind}`)
						}
						image={showImages(item.show!, preferOriginal).poster}
						badge={item.character?.image ?? null}
						onFocus={() => {
							const show = detailsHero(item.show!, preferOriginal, t);
							setHero({
								id: item.id,
								thumbnail: show.thumbnail,
								person,
								role: {
									...show,
									as: item.character
										? t("show.staff-as", { character: item.character.name })
										: t(`show.staff-kind.${item.kind}`),
									face: item.character?.image ?? null,
								},
							});
						}}
					/>
				</View>
			)}
			Loader={() => <CharacterCard.Loader />}
			Empty={<EmptyView message={t("show.staff-none")} />}
			snapToAlignment="item"
			scrollAnimationDuration={380}
			fadingEdgeLength={{ start: fadeHeight, end: 0 }}
			contentContainerStyle={{
				paddingTop: fadeHeight,
				paddingBottom: rem(50),
				// align the posters with the hero's text
				paddingLeft: rem(9),
				paddingRight: rem(8),
			}}
		/>
	);
};

export const StaffPage = () => {
	const [slug] = useQueryState<string>("slug", undefined!);
	const { data: staff } = useDLE(StaffHeader.query(slug));
	const person = { name: staff?.name ?? "", image: staff?.image ?? null };
	const item = staff ? { id: slug, thumbnail: null, person, role: null } : null;

	return (
		<TvHero
			rail={false}
			Item={StaffHeroItem}
			initial={item}
			headerClassName="h-130"
			header={staff && item && <PersonHeader staff={staff} item={item} />}
		>
			{staff && <Head title={staff.name} image={staff.image?.high} />}
			<FocusGroup autoFocus className="flex-1">
				<Roles slug={slug} person={person} />
			</FocusGroup>
		</TvHero>
	);
};
