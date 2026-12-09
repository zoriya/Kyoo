import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { InfiniteFetch } from "~/data";
import { showImages } from "~/models/utils/images";
import { Container, H2, rem } from "~/primitives";
import { CharacterCard } from "~/ui/details/staff";
import { useSetting } from "~/ui/settings/base";
import { cn, useQueryState } from "~/utils";
import { EmptyView } from "../empty-view";
import { StaffHeader } from "./header";

export const StaffPage = () => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const [slug] = useQueryState<string>("slug", undefined!);
	const insets = useSafeAreaInsets();

	return (
		<InfiniteFetch
			contentContainerClassName={cn(Container.className, "mx-auto")}
			extraData={preferOriginal}
			query={StaffHeader.rolesQuery(slug)}
			layout={StaffPage.layout}
			Header={
				<>
					<StaffHeader slug={slug} />
					<View className="mt-4 mb-3">
						<H2>{t("show.roles")}</H2>
					</View>
				</>
			}
			Render={({ item }) => (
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
					badgeClassName="h-21 w-16"
				/>
			)}
			Loader={() => <CharacterCard.Loader />}
			Empty={<EmptyView message={t("show.staff-none")} className="py-8" />}
			contentContainerStyle={{ paddingBottom: insets.bottom + rem(4) }}
		/>
	);
};

StaffPage.layout = {
	layout: "grid",
	numColumns: { xs: 2, sm: 3, md: 4, lg: 5, xl: 6 },
	gap: rem(2),
	size: rem(75),
} as const;
