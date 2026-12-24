import { EntityMixin, Invalidate } from "@data-client/rest";
import Add from "@material-symbols/svg-400/rounded/add.svg";
import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import Close from "@material-symbols/svg-400/rounded/close-fill.svg";
import Edit from "@material-symbols/svg-400/rounded/edit.svg";
import Key from "@material-symbols/svg-400/rounded/key.svg";
import MoreVert from "@material-symbols/svg-400/rounded/more_vert.svg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { z } from "zod/v4";
import { InfiniteFetch, type QueryIdentifier, useMutation } from "~/data";
import type { KyooError } from "~/models";
import { typed } from "~/models/utils/utils";
import {
	Avatar,
	Button,
	Icon,
	IconButton,
	Input,
	Menu,
	P,
	Popup,
	PressableFeedback,
	rem,
	Skeleton,
	SubP,
	tooltip,
	useBreakpointValue,
} from "~/primitives";
import { cn, relativeTime } from "~/utils";
import { EmptyView } from "../empty-view";
import { NeedPermission } from "../need-permission";

const apiKey = z
	.object({
		id: z.string(),
		name: z.string(),
		createAt: z.coerce.date(),
		lastUsed: z.coerce.date(),
		claims: z.looseObject({
			permissions: z.array(z.string()).default([]),
		}),
		kind: z.enum(["custom", "env", "lazy"]),
		// only answered when the key is created
		token: z.string().optional(),
	})
	.transform((x) => ({
		...x,
		// env keys & unclaimed lazy keys are not stored in the database so they have zero dates
		isStored: x.createAt.getUTCFullYear() > 1,
	}));
class ApiKey extends EntityMixin(typed<z.infer<typeof apiKey>>(class {}), {
	key: "ApiKey",
}) {
	static parser = apiKey.pipe(z.custom<ApiKey>());

	// the token is shown once when the key is created, it never enters the store
	static process({ token: _, ...rest }: ApiKey) {
		return rest;
	}
}

const permissions = [
	"users.read",
	"users.write",
	"users.delete",
	"apikeys.read",
	"apikeys.write",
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
];

const ApiKeyRow = ({
	apikey: { id, name, createAt, lastUsed, claims, kind, isStored },
	open,
}: {
	apikey: ApiKey;
	open: () => void;
}) => {
	const { t, i18n } = useTranslation();

	const { mutate } = useMutation(() => ({
		method: "DELETE",
		path: ["auth", "keys", id],
		optimisticSchema: new Invalidate(ApiKey),
		optimistic: () => ({ id }),
	}));

	return (
		<PressableFeedback
			onPress={open}
			className="flex-row items-center gap-4 bg-card px-5 py-3 ring-highlight outline-0 transition-colors ring-inset focus-visible:ring-3 highlighted:bg-elevated"
		>
			<View className="h-10 w-10 items-center justify-center rounded-full bg-slate-500/15">
				<Icon icon={Key} className="h-5 w-5 fill-link dark:fill-link" />
			</View>
			<View className="min-w-0 flex-1">
				<P
					numberOfLines={1}
					className="text-[15px] font-semibold text-slate-900 dark:text-slate-50"
				>
					{name}
				</P>
				<SubP numberOfLines={1}>{claims.permissions.join(", ")}</SubP>
			</View>
			<P
				className="hidden w-45 shrink-0 text-sm md:flex"
				{...(isStored && tooltip(createAt.toLocaleString(i18n.language)))}
			>
				{isStored ? relativeTime(createAt, i18n.language) : "-"}
			</P>
			<P
				className="hidden w-45 shrink-0 text-sm md:flex"
				{...(isStored && tooltip(lastUsed.toLocaleString(i18n.language)))}
			>
				{isStored ? relativeTime(lastUsed, i18n.language) : "-"}
			</P>
			{kind !== "custom" ? (
				<View
					className="h-10 w-10 items-center justify-center"
					{...tooltip(
						kind === "env"
							? t("admin.apikeys.env")
							: isStored
								? t("admin.apikeys.lazy.claimed")
								: t("admin.apikeys.lazy.unclaimed"),
					)}
				>
					<SubP>{kind === "env" ? "ENV" : "LAZY"}</SubP>
				</View>
			) : (
				<Menu Trigger={IconButton} icon={MoreVert}>
					<Menu.Item
						label={t("admin.apikeys.edit")}
						icon={Edit}
						onSelect={open}
					/>
					<Menu.Item
						label={t("admin.apikeys.delete")}
						icon={Close}
						onSelect={async () => await mutate()}
					/>
				</Menu>
			)}
		</PressableFeedback>
	);
};

ApiKeyRow.Loader = () => {
	return (
		<View className="flex-row items-center gap-4 bg-card px-5 py-3">
			<Avatar.Loader className="h-10 w-10" />
			<View className="flex-1 gap-1">
				<Skeleton className="h-4 w-1/3" />
				<Skeleton className="h-3 w-2/3" />
			</View>
			<Skeleton className="hidden h-4 w-45 md:flex" />
			<Skeleton className="hidden h-4 w-45 md:flex" />
			<Icon icon={MoreVert} />
		</View>
	);
};

const ApiKeysHeader = ({ create }: { create: () => void }) => {
	const { t } = useTranslation();

	return (
		<View className="gap-6 pt-6">
			<Button
				icon={Add}
				text={t("admin.apikeys.create")}
				onPress={create}
				className="h-10 self-start border border-outline bg-transparent pr-4 pl-3.5 highlighted:bg-slate-500/15"
				textClassName="text-sm font-medium text-slate-900 dark:text-slate-100"
				iconClassName="fill-slate-900 dark:fill-slate-100"
			/>
			<View className="flex-row items-center gap-4 rounded-t-2xl border-b border-outline bg-card px-5 py-3.5">
				<SubP className="flex-1 text-xs font-semibold tracking-widest uppercase">
					{t("admin.apikeys.table.name")}
				</SubP>
				<SubP className="hidden w-45 shrink-0 text-xs font-semibold tracking-widest uppercase md:flex">
					{t("admin.apikeys.table.createdAt")}
				</SubP>
				<SubP className="hidden w-45 shrink-0 text-xs font-semibold tracking-widest uppercase md:flex">
					{t("admin.apikeys.table.lastUsed")}
				</SubP>
				<View className="w-10" />
			</View>
		</View>
	);
};

const PermissionChip = ({
	permission,
	selected,
	onPress,
}: {
	permission: string;
	selected?: boolean;
	onPress?: () => void;
}) => {
	return (
		<PressableFeedback
			onPress={onPress}
			disabled={!onPress}
			className={cn(
				"h-8 flex-row items-center gap-1.5 rounded-full border px-3 ring-highlight outline-0 transition-colors focus-visible:ring-3",
				selected
					? "border-accent bg-selected highlighted:bg-selected-highlight"
					: "border-outline",
				onPress && !selected && "highlighted:bg-slate-500/15",
			)}
		>
			{selected && (
				<Icon
					icon={Check}
					className="h-4 w-4 fill-accent dark:fill-purple-300"
				/>
			)}
			<P
				className={cn(
					"text-[13px] font-medium text-slate-800 dark:text-slate-200",
					selected && "text-slate-900 dark:text-slate-50",
				)}
			>
				{permission.split(".").slice(1).join(".") || permission}
			</P>
		</PressableFeedback>
	);
};

const ApiKeyPopup = ({
	apikey,
	close,
}: {
	apikey: ApiKey | null;
	close: () => void;
}) => {
	const { t, i18n } = useTranslation();
	const [name, setName] = useState(apikey?.name ?? "");
	const [selected, setSelected] = useState<string[]>(
		apikey?.claims.permissions ?? ["core.read"],
	);
	const [token, setToken] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	// env & lazy keys are defined in the env, they can't be edited
	const readonly = apikey ? apikey.kind !== "custom" : false;
	const others = Object.entries(apikey?.claims ?? {}).filter(
		([key]) => key !== "permissions",
	);

	const { mutate, isPending } = useMutation(
		(body: { name?: string; claims: Record<string, unknown> }) => ({
			method: apikey ? "PATCH" : "POST",
			path: apikey ? ["auth", "keys", apikey.id] : ["auth", "keys"],
			body,
			schema: ApiKey,
			invalidate: ["auth", "keys"],
		}),
	);
	const { mutate: deleteKey, isPending: isDeleting } = useMutation(() => ({
		method: "DELETE",
		path: ["auth", "keys", apikey?.id ?? ""],
		optimisticSchema: new Invalidate(ApiKey),
		optimistic: () => ({ id: apikey?.id }),
	}));

	if (token) {
		return (
			<Popup
				title={t("admin.apikeys.create")}
				icon={Key}
				close={close}
				containerClassName="max-w-xl"
			>
				<P className="text-sm">{t("admin.apikeys.token")}</P>
				<Input
					value={token}
					editable={false}
					selectTextOnFocus
					containerClassName="mt-3 h-11 rounded-xl"
					className="font-mono text-sm"
				/>
				<View className="-mx-6 mt-6 flex-row justify-end border-t border-outline px-6 pt-5">
					<Button text={t("misc.close")} onPress={close} className="min-w-24" />
				</View>
			</Popup>
		);
	}

	return (
		<Popup
			title={apikey ? apikey.name : t("admin.apikeys.create")}
			icon={Key}
			close={close}
			containerClassName="max-w-xl"
		>
			{readonly ? (
				<SubP>
					{apikey?.kind === "env"
						? t("admin.apikeys.env")
						: apikey?.isStored
							? t("admin.apikeys.lazy.claimed")
							: t("admin.apikeys.lazy.unclaimed")}
				</SubP>
			) : (
				<Input
					value={name}
					onChangeText={(v) => setName(v.replace(/[^a-zA-Z]/g, ""))}
					placeholder={t("admin.apikeys.name")}
					autoCapitalize="none"
					autoCorrect={false}
					autoFocus={!apikey}
					containerClassName="h-11 rounded-xl"
					className="text-sm"
				/>
			)}
			{apikey?.isStored && (
				<View className="mt-2">
					<SubP>{`${t("admin.apikeys.table.createdAt")}: ${relativeTime(apikey.createAt, i18n.language)}`}</SubP>
					<SubP>{`${t("admin.apikeys.table.lastUsed")}: ${relativeTime(apikey.lastUsed, i18n.language)}`}</SubP>
				</View>
			)}
			<SubP className="mt-5 mb-2 text-xs font-semibold tracking-widest uppercase">
				{t("admin.apikeys.permissions")}
			</SubP>
			{readonly && selected.length === 0 && <P>-</P>}
			{/* one row per group (users, core, scanner...), its actions as chips */}
			<View className="overflow-hidden rounded-xl border border-outline">
				{[
					...Map.groupBy(
						readonly ? selected : [...new Set([...permissions, ...selected])],
						(x) => x.split(".")[0],
					),
				].map(([group, perms], i) => (
					<View
						key={group}
						className={cn(
							"flex-row items-center gap-4 px-4 py-2.5",
							i > 0 && "border-t border-outline",
						)}
					>
						<P className="w-20 text-sm font-semibold">{group}</P>
						<View className="flex-1 flex-row flex-wrap gap-2">
							{perms.map((x) => (
								<PermissionChip
									key={x}
									permission={x}
									selected={!readonly && selected.includes(x)}
									onPress={
										readonly
											? undefined
											: () =>
													setSelected((s) =>
														s.includes(x)
															? s.filter((p) => p !== x)
															: [...s, x],
													)
									}
								/>
							))}
						</View>
					</View>
				))}
			</View>
			{others.length > 0 && (
				<>
					<SubP className="mt-5 mb-2 text-xs font-semibold tracking-widest uppercase">
						{t("admin.apikeys.claims")}
					</SubP>
					{others.map(([key, value]) => (
						<View key={key} className="flex-row flex-wrap gap-2">
							<P className="font-semibold">{key}:</P>
							<P className="shrink">{JSON.stringify(value)}</P>
						</View>
					))}
				</>
			)}
			{error && <P className="mt-2 text-red-500">{error}</P>}
			<View className="-mx-6 mt-6 flex-row flex-wrap justify-end gap-2 border-t border-outline px-6 pt-5">
				{apikey?.isStored && (
					<Button
						text={readonly ? t("admin.apikeys.lazy.revoke") : t("misc.delete")}
						icon={Close}
						disabled={isDeleting}
						onPress={async () => {
							setError(null);
							try {
								await deleteKey();
								close();
							} catch (e) {
								setError((e as KyooError).message);
							}
						}}
						className="min-w-24 border border-rose-500/50 bg-transparent sm:mr-auto highlighted:bg-rose-500/15"
						textClassName="text-rose-600 dark:text-rose-300"
						iconClassName="fill-rose-600 dark:fill-rose-300"
					/>
				)}
				{readonly ? (
					<Button
						text={t("misc.close")}
						onPress={close}
						className={cn(
							"min-w-24",
							"border border-outline bg-transparent highlighted:bg-slate-500/15",
						)}
						textClassName="text-slate-900 dark:text-slate-100"
					/>
				) : (
					<>
						<Button
							text={t("misc.cancel")}
							onPress={close}
							className={cn(
								"min-w-24",
								"border border-outline bg-transparent highlighted:bg-slate-500/15",
							)}
							textClassName="text-slate-900 dark:text-slate-100"
						/>
						<Button
							text={apikey ? t("misc.save") : t("admin.apikeys.create")}
							disabled={isPending || !name}
							onPress={async () => {
								setError(null);
								const body = {
									name: name !== apikey?.name ? name : undefined,
									// claims are replaced on edit, keep the ones we don't manage here
									claims: { ...apikey?.claims, permissions: selected },
								};
								try {
									const ret = await mutate(body);
									if (ret.token) setToken(ret.token);
									else close();
								} catch (e) {
									setError((e as KyooError).message);
								}
							}}
							className="min-w-24"
						/>
					</>
				)}
			</View>
		</Popup>
	);
};

export const AdminApiKeysPage = () => {
	const { t } = useTranslation();
	const [popup, setPopup] = useState<ApiKey | "create" | null>(null);
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });
	const close = () => setPopup(null);

	return (
		<NeedPermission permission="apikeys.read">
			<InfiniteFetch
				query={AdminApiKeysPage.query()}
				layout={{
					layout: "vertical",
					numColumns: 1,
					size: rem(16),
					gap: 0,
				}}
				contentContainerStyle={{ paddingLeft: padding, paddingRight: padding }}
				Header={<ApiKeysHeader create={() => setPopup("create")} />}
				Footer={<View className="mb-12 h-3 rounded-b-2xl bg-card" />}
				Render={({ item }) => (
					<ApiKeyRow apikey={item} open={() => setPopup(item)} />
				)}
				Loader={() => <ApiKeyRow.Loader />}
				Empty={<EmptyView message={t("admin.apikeys.empty")} />}
			/>
			{popup && (
				<ApiKeyPopup apikey={popup === "create" ? null : popup} close={close} />
			)}
		</NeedPermission>
	);
};

AdminApiKeysPage.query = (): QueryIdentifier<ApiKey> => ({
	schema: ApiKey,
	path: ["auth", "keys"],
	infinite: true,
});
