import { Invalidate } from "@data-client/rest";
import Admin from "@material-symbols/svg-400/rounded/admin_panel_settings.svg";
import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import Close from "@material-symbols/svg-400/rounded/close-fill.svg";
import MoreVert from "@material-symbols/svg-400/rounded/more_vert.svg";
import Search from "@material-symbols/svg-400/rounded/search.svg";
import { Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
	InfiniteView,
	type QueryIdentifier,
	useDLE,
	useInfiniteFetch,
	useMutation,
} from "~/data";
import { User } from "~/models";
import { AuthInfo } from "~/models/auth-info";
import {
	Avatar,
	HR,
	Icon,
	IconButton,
	Input,
	Link,
	Menu,
	P,
	rem,
	Skeleton,
	SubP,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { cn, relativeTime } from "~/utils";
import { NeedPermission } from "../need-permission";

export const Badge = ({
	text,
	className,
	textClassName,
}: {
	text: string;
	className?: string;
	textClassName?: string;
}) => (
	<View className={cn("rounded-md px-2 py-px", className)}>
		<P className={cn("text-[11px] font-semibold", textClassName)}>{text}</P>
	</View>
);

const UserRow = ({
	id,
	logo,
	username,
	lastSeen,
	oidc,
	oidcInfo,
	isVerified,
	isAdmin,
}: {
	id: string;
	logo: string;
	username: string;
	lastSeen: Date;
	oidc: User["oidc"];
	oidcInfo?: AuthInfo["oidc"];
	isVerified: boolean;
	isAdmin: boolean;
}) => {
	const { t, i18n } = useTranslation();
	const oidcProviders = Object.keys(oidc);

	const { mutate: editUser } = useMutation((action: "verify" | "admin") => ({
		method: "PATCH",
		path: ["auth", "users", id],
		body: {
			claims:
				action === "verify"
					? { verified: true }
					: {
							permissions: [
								"users.read",
								"users.write",
								"users.delete",
								"apikeys.read",
								"apikeys.write",
								"webhooks.read",
								"webhooks.write",
								"core.read",
								"core.write",
								"core.play",
								"scanner.trigger",
								"scanner.guess",
								"scanner.search",
								"scanner.add",
								"requests.read",
								"requests.create",
								"requests.write",
								"requests.impersonate",
							],
						},
		},
		schema: User,
	}));
	const { mutate: deleteUser } = useMutation(() => ({
		method: "DELETE",
		path: ["auth", "users", id],
		optimisticSchema: new Invalidate(User),
		optimistic: () => ({ id }),
	}));

	return (
		<Link
			href={`/profiles/${username}`}
			className="flex-row items-center gap-4 bg-card px-5 py-3 ring-highlight outline-0 transition-colors ring-inset focus-visible:ring-3 highlighted:bg-elevated"
		>
			<Avatar
				src={logo}
				placeholder={username}
				className="h-10 w-10 justify-center"
				placeholderClassName="font-semibold"
			/>
			<View className="min-w-0 flex-1 gap-1">
				<P
					numberOfLines={1}
					className="text-[15px] font-semibold text-slate-900 dark:text-slate-50"
				>
					{username}
				</P>
				<View className="flex-row gap-1.5">
					<Badge
						text={t(
							isAdmin ? "admin.users.adminUser" : "admin.users.regularUser",
						)}
						className={isAdmin ? "bg-accent/25" : "bg-slate-500/20"}
						textClassName={cn(isAdmin && "text-accent dark:text-purple-200")}
					/>
					{!isVerified && (
						<Badge
							text={t("admin.users.unverifed")}
							className="bg-amber-500/20"
							textClassName="text-amber-700 dark:text-amber-200"
						/>
					)}
				</View>
			</View>
			<P
				className="hidden w-45 shrink-0 text-sm sm:flex"
				{...tooltip(lastSeen.toLocaleString(i18n.language))}
			>
				{relativeTime(lastSeen, i18n.language)}
			</P>
			<P numberOfLines={1} className="hidden w-45 shrink-0 text-sm md:flex">
				{oidcProviders.map((x) => oidcInfo?.[x]?.name ?? x).join(", ") ||
					t("admin.users.password")}
			</P>
			<Menu Trigger={IconButton} icon={MoreVert}>
				{() => (
					<>
						{!isVerified && (
							<Menu.Item
								label={t("admin.users.verify")}
								icon={Check}
								onSelect={async () => await editUser("verify")}
							/>
						)}
						<Menu.Item
							label={t("admin.users.set-permissions")}
							icon={Admin}
							onSelect={async () => await editUser("admin")}
						/>
						<HR />
						<Menu.Item
							label={t("admin.users.delete")}
							icon={Close}
							onSelect={async () => await deleteUser()}
						/>
					</>
				)}
			</Menu>
		</Link>
	);
};

UserRow.Loader = () => {
	return (
		<View className="flex-row items-center gap-4 bg-card px-5 py-3">
			<Avatar.Loader className="h-10 w-10" />
			<View className="flex-1 gap-1">
				<Skeleton className="h-4 w-32" />
				<Skeleton className="h-3 w-12" />
			</View>
			<Skeleton className="hidden h-4 w-45 sm:flex" />
			<Skeleton className="hidden h-4 w-45 md:flex" />
			<Icon icon={MoreVert} />
		</View>
	);
};

const UsersHeader = ({
	search,
	setSearch,
	count,
}: {
	search: string;
	setSearch: (q: string) => void;
	count?: number;
}) => {
	const { t } = useTranslation();

	return (
		<View className="gap-6 pt-6">
			<View className="flex-row flex-wrap items-center gap-3">
				<Input
					value={search}
					onChangeText={setSearch}
					placeholder={t("admin.users.search")}
					left={<Icon icon={Search} className="mr-2 h-5 w-5" />}
					containerClassName="w-80 max-w-full rounded-full py-2"
					className="text-sm"
				/>
				{count !== undefined && (
					<P className="text-sm">{t("admin.users.count", { count })}</P>
				)}
			</View>
			<View className="flex-row items-center gap-4 rounded-t-2xl border-b border-outline bg-card px-5 py-3.5">
				{[
					["flex-1", "admin.users.table.username"],
					["hidden w-45 sm:flex", "admin.users.table.lastSeen"],
					["hidden w-45 md:flex", "admin.users.table.oidc"],
				].map(([className, key]) => (
					<SubP
						key={key}
						className={cn(
							"shrink-0 text-xs font-semibold tracking-widest uppercase",
							className,
						)}
					>
						{t(key as "admin.users.table.username")}
					</SubP>
				))}
				<View className="w-10" />
			</View>
		</View>
	);
};

const UsersList = ({
	source,
}: {
	source?: ReturnType<typeof useInfiniteFetch<User>>;
}) => {
	const { data } = useDLE(AdminUsersPage.authQuery());
	const [search, setSearch] = useState("");
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });
	// the api can't search users, only the loaded ones are filtered
	const items = source?.items.filter((x) =>
		x.username.toLowerCase().includes(search.toLowerCase()),
	);

	return (
		<InfiniteView
			source={{
				fetchNextPage: () => false,
				hasNextPage: false,
				isFetching: !source,
				refetch: () => {},
				isRefetching: false,
				...source,
				items,
			}}
			layout={{ layout: "vertical", numColumns: 1, size: rem(16), gap: 0 }}
			contentContainerStyle={{ paddingLeft: padding, paddingRight: padding }}
			Header={
				<UsersHeader
					search={search}
					setSearch={setSearch}
					count={items?.length}
				/>
			}
			Footer={<View className="mb-12 h-3 rounded-b-2xl bg-card" />}
			Render={({ item }) => (
				<UserRow
					{...item}
					oidcInfo={data?.oidc}
					isVerified={item.claims.verified}
				/>
			)}
			Loader={() => <UserRow.Loader />}
		/>
	);
};

const UsersFetch = () => (
	<UsersList source={useInfiniteFetch(AdminUsersPage.query())} />
);

export const AdminUsersPage = () => (
	<NeedPermission permission="users.read">
		<Suspense fallback={<UsersList />}>
			<UsersFetch />
		</Suspense>
	</NeedPermission>
);

AdminUsersPage.query = (): QueryIdentifier<User> => ({
	schema: User,
	path: ["auth", "users"],
	infinite: true,
});

AdminUsersPage.authQuery = (): QueryIdentifier<AuthInfo> => ({
	schema: AuthInfo,
	path: ["auth", "info"],
});
