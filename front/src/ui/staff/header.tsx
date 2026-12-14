import Person from "@material-symbols/svg-400/rounded/person-fill.svg";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Fetch, type QueryIdentifier } from "~/data";
import { Role, Staff } from "~/models";
import { H1, Head, P, Poster, Skeleton, SubP } from "~/primitives";
import { ExternalIdChip } from "~/ui/details/about";
import { HeroChip } from "~/ui/home/hero-details";

export const StaffHeader = ({ slug }: { slug: string }) => {
	const { t } = useTranslation();

	return (
		<Fetch
			query={StaffHeader.query(slug)}
			Render={(staff) => (
				<View className="items-center gap-5 pt-6 pb-4 sm:flex-row sm:items-start sm:gap-8 sm:pt-10">
					<Head title={staff.name} image={staff.image?.high} />
					<Poster
						src={staff.image}
						quality="medium"
						alt={staff.name}
						className="w-36 rounded-md shadow-lg shadow-black/40 sm:w-60"
					/>
					<View className="items-center sm:flex-1 sm:items-start sm:pt-2">
						{staff.occupations.length > 0 && (
							<HeroChip
								icon={Person}
								text={staff.occupations
									.map((x) => t(`show.staff-kind.${x}`))
									.join(" · ")}
								className="bg-gray-500/20"
								textClassName="text-slate-900 dark:text-slate-50"
								iconClassName="fill-slate-900 dark:fill-slate-50"
							/>
						)}
						<H1 className="text-center text-3xl sm:text-left sm:text-5xl">
							{staff.name}
						</H1>
						{staff.latinName && staff.latinName !== staff.name && (
							<SubP className="mt-1 font-headers text-lg font-semibold">
								{staff.latinName}
							</SubP>
						)}
						{Object.values(staff.externalId).some((x) =>
							x.some((y) => y.link),
						) && (
							<View className="mt-3 flex-row flex-wrap items-center gap-1.5">
								<P className="mr-1">{t("show.links")}:</P>
								{Object.entries(staff.externalId).map(([name, items]) => (
									<ExternalIdChip key={name} name={name} items={items} />
								))}
							</View>
						)}
					</View>
				</View>
			)}
			Loader={() => (
				<View className="items-center gap-5 pt-6 pb-4 sm:flex-row sm:items-start sm:gap-8 sm:pt-10">
					<Poster.Loader className="w-36 rounded-md sm:w-60" />
					<View className="w-full items-center sm:flex-1 sm:items-start sm:pt-2">
						<Skeleton className="mb-2.5 h-6 w-24 rounded-full" />
						<Skeleton className="h-12 w-2/3" />
						<Skeleton className="mt-2 h-5 w-1/3" />
					</View>
				</View>
			)}
		/>
	);
};

StaffHeader.query = (slug: string): QueryIdentifier<Staff> => ({
	path: ["api", "staff", slug],
	schema: Staff,
});

StaffHeader.rolesQuery = (slug: string): QueryIdentifier<Role> => ({
	path: ["api", "staff", slug, "roles"],
	schema: Role,
	params: { sort: "-airDate" },
	infinite: true,
});
