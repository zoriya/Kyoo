import Inbox from "@material-symbols/svg-400/rounded/inbox.svg";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { InfiniteFetch, type QueryIdentifier } from "~/data";
import {
	type KImage,
	RequestStatus,
	Show,
	type ShowRequest,
	showImages,
} from "~/models";
import {
	Button,
	Link,
	P,
	Poster,
	rem,
	Segmented,
	Skeleton,
	SubP,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { EmptyView } from "~/ui/empty-view";
import { NeedPermission } from "~/ui/need-permission";
import { Requesters, StatusPill, statusIcons } from "~/ui/requests";
import { useSetting } from "~/ui/settings/base";
import { relativeTime, uniqBy, useQueryState } from "~/utils";

const RequestRow = ({
	name,
	poster,
	href,
	reviewHref,
	request: { items, requestedAt },
	showStatus,
}: {
	name: string;
	poster: KImage | null;
	href: string;
	reviewHref: string;
	request: ShowRequest;
	showStatus: boolean;
}) => {
	const { t, i18n } = useTranslation();
	const users = uniqBy(
		items
			.flatMap((x) => x.users ?? [])
			.sort((a, b) => a.requestedAt.getTime() - b.requestedAt.getTime()),
		(x) => x.id,
	);

	return (
		<View className="flex-row items-center gap-4 bg-card px-5 py-3">
			<Link href={href} className="w-12 shrink-0">
				<Poster src={poster} quality="low" className="w-12 rounded-md" />
			</Link>
			<View className="min-w-0 flex-1">
				<Link href={href}>
					<P
						numberOfLines={1}
						className="font-semibold text-slate-900 dark:text-slate-200"
					>
						{name}
					</P>
				</Link>
			</View>
			<View className="hidden w-56 shrink-0 flex-row items-center gap-2.5 md:flex">
				<Requesters users={users} />
				<SubP className="text-sm">
					{t("requests.votes", { count: users.length })}
				</SubP>
			</View>
			<P
				className="hidden w-45 shrink-0 text-sm sm:flex"
				{...tooltip(requestedAt.toLocaleString(i18n.language))}
			>
				{relativeTime(requestedAt, i18n.language)}
			</P>
			{showStatus && (
				<View className="hidden w-45 shrink-0 flex-row flex-wrap gap-1.5 lg:flex">
					{RequestStatus.options
						.filter((status) => items.some((x) => x.status === status))
						.map((status) => (
							<StatusPill key={status} status={status} />
						))}
				</View>
			)}
			<Button
				as={Link}
				href={reviewHref}
				text={t("requests.review")}
				className="h-9 w-24 shrink-0 border border-slate-400/60 bg-transparent px-4 py-0 dark:border-outline highlighted:bg-slate-500/15"
				textClassName="text-sm text-slate-900 dark:text-slate-100"
			/>
		</View>
	);
};

RequestRow.Loader = () => {
	return (
		<View className="flex-row items-center gap-4 bg-card px-5 py-3">
			<Poster.Loader className="w-12 rounded-md" />
			<Skeleton className="h-4 flex-1" />
			<Skeleton className="hidden h-7 w-56 md:flex" />
			<Skeleton className="hidden h-4 w-45 sm:flex" />
			<Skeleton variant="custom" className="h-9 w-24 rounded-full" />
		</View>
	);
};

const filters = ["all", "pending", "approved", "denied", "available"] as const;

export const AdminRequestsPage = () => {
	const { t } = useTranslation();
	const [preferOriginal] = useSetting("preferOriginal", "non-logo");
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });
	const [status, setStatus] = useQueryState<(typeof filters)[number]>(
		"status",
		"pending",
	);

	return (
		<NeedPermission permission="requests.write">
			<InfiniteFetch
				query={AdminRequestsPage.query(status)}
				layout={{
					layout: "vertical",
					numColumns: 1,
					size: rem(24),
					gap: 0,
				}}
				contentContainerStyle={{ paddingLeft: padding, paddingRight: padding }}
				Header={
					<View className="gap-6 pt-6">
						<Segmented
							value={status}
							setValue={setStatus}
							options={filters.map((x) => ({
								label:
									x === "all"
										? t("profile.statuses.all")
										: x === "pending"
											? t("admin.unmatched.status-pending")
											: t(`requests.status.${x}`),
								value: x,
								icon: x === "all" ? Inbox : statusIcons[x],
							}))}
						/>
						<View className="flex-row items-center gap-4 rounded-t-2xl border-b border-outline bg-card px-5 py-3.5">
							<SubP className="flex-1 text-xs font-semibold tracking-widest uppercase">
								{t("requests.table.show")}
							</SubP>
							<SubP className="hidden w-56 shrink-0 text-xs font-semibold tracking-widest uppercase md:flex">
								{t("requests.table.requestedBy")}
							</SubP>
							<SubP className="hidden w-45 shrink-0 text-xs font-semibold tracking-widest uppercase sm:flex">
								{t("requests.table.date")}
							</SubP>
							{status === "all" && (
								<SubP className="hidden w-45 shrink-0 text-xs font-semibold tracking-widest uppercase lg:flex">
									{t("show.status")}
								</SubP>
							)}
							<View className="w-24" />
						</View>
					</View>
				}
				Footer={<View className="mb-12 h-3 rounded-b-2xl bg-card" />}
				Empty={<EmptyView message={t("requests.empty")} className="bg-card" />}
				Render={({ item }) =>
					item.kind !== "collection" && item.request ? (
						<RequestRow
							name={item.name}
							poster={showImages(item, preferOriginal).poster}
							href={item.href}
							reviewHref={`/${item.kind}s/${item.slug}/review`}
							request={item.request}
							showStatus={status === "all"}
						/>
					) : null
				}
				Loader={() => <RequestRow.Loader />}
			/>
		</NeedPermission>
	);
};

AdminRequestsPage.query = (
	status: (typeof filters)[number],
): QueryIdentifier<Show> => ({
	schema: Show,
	path: ["api", "shows"],
	params: {
		filter:
			status !== "all"
				? `requestStatus eq ${status}`
				: RequestStatus.options
						.map((x) => `requestStatus eq ${x}`)
						.join(" or "),
		sort:
			status === "pending" ? ["-requestVotes", "requestedAt"] : "-requestedAt",
		with: ["request"],
	},
	infinite: true,
});
