import { EntityMixin, Invalidate } from "@data-client/rest";
import Add from "@material-symbols/svg-400/rounded/add.svg";
import Close from "@material-symbols/svg-400/rounded/close-fill.svg";
import Edit from "@material-symbols/svg-400/rounded/edit.svg";
import Key from "@material-symbols/svg-400/rounded/key.svg";
import MoreVert from "@material-symbols/svg-400/rounded/more_vert.svg";
import Send from "@material-symbols/svg-400/rounded/send.svg";
import WebhookIcon from "@material-symbols/svg-400/rounded/webhook.svg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { z } from "zod/v4";
import {
	InfiniteFetch,
	type QueryIdentifier,
	useDLE,
	useMutation,
} from "~/data";
import { Event, type KyooError } from "~/models";
import { typed } from "~/models/utils/utils";
import {
	Avatar,
	Button,
	Chip,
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

const webhook = z.object({
	id: z.string(),
	name: z.string(),
	url: z.string(),
	kinds: z.array(z.string()).nullable(),
	source: z.enum(["env", "custom"]),
	createdAt: z.coerce.date(),
	lastDeliveredAt: z.coerce.date().nullable(),
	lastStatus: z.number().nullable(),
	lastError: z.string().nullable(),
});
class Webhook extends EntityMixin(typed<z.infer<typeof webhook>>(class {}), {
	key: "Webhook",
}) {
	static parser = webhook.pipe(z.custom<Webhook>());
}

const publicKey = z.object({ publicKey: z.string() });
class WebhookPublicKey extends EntityMixin(
	typed<z.infer<typeof publicKey>>(class {}),
	{ key: "WebhookPublicKey", pk: "publicKey" },
) {
	static parser = publicKey.pipe(z.custom<WebhookPublicKey>());
}

const kinds = Event.options.flatMap(({ shape: { kind } }) =>
	"options" in kind ? kind.options : [...kind.values],
);

const useTestWebhook = (id: string) =>
	useMutation<void, { status: number | null; error: string | null }>(() => ({
		method: "POST",
		path: ["api", "webhooks", id, "test"],
	}));

const WebhookRow = ({
	webhook: { id, name, url, source, lastDeliveredAt, lastError },
	open,
}: {
	webhook: Webhook;
	open: () => void;
}) => {
	const { t, i18n } = useTranslation();

	const { mutate } = useMutation(() => ({
		method: "DELETE",
		path: ["api", "webhooks", id],
		optimisticSchema: new Invalidate(Webhook),
		optimistic: () => ({ id }),
	}));
	const { mutate: test } = useTestWebhook(id);

	return (
		<PressableFeedback
			onPress={open}
			className="flex-row items-center gap-4 bg-card px-5 py-3 ring-highlight outline-0 transition-colors ring-inset focus-visible:ring-3 highlighted:bg-elevated"
		>
			<View className="h-10 w-10 items-center justify-center rounded-full bg-slate-500/15">
				<Icon icon={WebhookIcon} className="h-5 w-5 fill-link dark:fill-link" />
			</View>
			<View className="min-w-0 flex-1">
				<P
					numberOfLines={1}
					className="text-[15px] font-semibold text-slate-900 dark:text-slate-50"
				>
					{name}
				</P>
				<SubP numberOfLines={1}>{url}</SubP>
			</View>
			<P
				numberOfLines={1}
				className={cn(
					"hidden w-45 shrink-0 text-sm md:flex",
					lastError && "text-rose-600 dark:text-rose-300",
				)}
				{...((lastError || lastDeliveredAt) &&
					tooltip(lastError ?? lastDeliveredAt!.toLocaleString(i18n.language)))}
			>
				{lastError ??
					(lastDeliveredAt
						? relativeTime(lastDeliveredAt, i18n.language)
						: "-")}
			</P>
			{source === "env" ? (
				<View
					className="h-10 w-10 items-center justify-center"
					{...tooltip(t("admin.apikeys.env"))}
				>
					<SubP>ENV</SubP>
				</View>
			) : (
				<Menu Trigger={IconButton} icon={MoreVert}>
					<Menu.Item
						label={t("admin.webhooks.test")}
						icon={Send}
						onSelect={async () => await test()}
					/>
					<Menu.Item label={t("misc.edit")} icon={Edit} onSelect={open} />
					<Menu.Item
						label={t("misc.delete")}
						icon={Close}
						onSelect={async () => await mutate()}
					/>
				</Menu>
			)}
		</PressableFeedback>
	);
};

WebhookRow.Loader = () => {
	return (
		<View className="flex-row items-center gap-4 bg-card px-5 py-3">
			<Avatar.Loader className="h-10 w-10" />
			<View className="flex-1 gap-1">
				<Skeleton className="h-4 w-1/3" />
				<Skeleton className="h-3 w-2/3" />
			</View>
			<Skeleton className="hidden h-4 w-45 md:flex" />
			<Icon icon={MoreVert} />
		</View>
	);
};

const WebhooksHeader = ({ create }: { create: () => void }) => {
	const { t } = useTranslation();

	return (
		<View className="gap-6 pt-6">
			<Button
				icon={Add}
				text={t("admin.webhooks.create")}
				onPress={create}
				variant="outline"
				className="h-10 self-start pr-4 pl-3.5"
				textClassName="text-sm font-medium"
			/>
			<View className="flex-row items-center gap-4 rounded-t-2xl border-b border-outline bg-card px-5 py-3.5">
				<SubP className="flex-1 text-xs font-semibold tracking-widest uppercase">
					{t("admin.apikeys.table.name")}
				</SubP>
				<SubP className="hidden w-45 shrink-0 text-xs font-semibold tracking-widest uppercase md:flex">
					{t("admin.webhooks.table.lastDelivery")}
				</SubP>
				<View className="w-10" />
			</View>
		</View>
	);
};

const WebhooksFooter = () => {
	const { t } = useTranslation();
	const { data } = useDLE(WebhooksFooter.keyQuery());

	return (
		<View className="mb-12 gap-6">
			<View className="h-3 rounded-b-2xl bg-card" />
			<View className="gap-2 rounded-2xl bg-card px-5 py-4">
				<View className="flex-row items-center gap-3">
					<Icon icon={Key} className="h-5 w-5 fill-link dark:fill-link" />
					<P className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">
						{t("admin.webhooks.signature.title")}
					</P>
				</View>
				<SubP>{t("admin.webhooks.signature.description")}</SubP>
				{data ? (
					<P selectable className="font-mono text-sm">
						{data.publicKey}
					</P>
				) : (
					<Skeleton className="h-5 w-2/3" />
				)}
			</View>
		</View>
	);
};

WebhooksFooter.keyQuery = (): QueryIdentifier<WebhookPublicKey> => ({
	schema: WebhookPublicKey,
	path: ["api", "webhooks", "public-key"],
});

const WebhookPopup = ({
	webhook,
	close,
}: {
	webhook: Webhook | null;
	close: () => void;
}) => {
	const { t, i18n } = useTranslation();
	const [name, setName] = useState(webhook?.name ?? "");
	const [url, setUrl] = useState(webhook?.url ?? "");
	const [selected, setSelected] = useState<string[]>(webhook?.kinds ?? []);
	const [error, setError] = useState<string | null>(null);
	const [testResult, setTestResult] = useState<string | null>(null);
	const readonly = webhook?.source === "env";

	const { mutate, isPending } = useMutation(
		(body: { name?: string; url?: string; kinds: string[] | null }) => ({
			method: webhook ? "PATCH" : "POST",
			path: webhook ? ["api", "webhooks", webhook.id] : ["api", "webhooks"],
			body,
			schema: Webhook,
			invalidate: webhook ? undefined : ["api", "webhooks"],
		}),
	);
	const { mutate: deleteHook, isPending: isDeleting } = useMutation(() => ({
		method: "DELETE",
		path: ["api", "webhooks", webhook?.id ?? ""],
		optimisticSchema: new Invalidate(Webhook),
		optimistic: () => ({ id: webhook?.id }),
	}));
	const { mutate: test, isPending: isTesting } = useTestWebhook(
		webhook?.id ?? "",
	);

	return (
		<Popup
			title={webhook ? webhook.name : t("admin.webhooks.create")}
			icon={WebhookIcon}
			close={close}
			containerClassName="max-w-xl"
		>
			{readonly && <SubP>{t("admin.apikeys.env")}</SubP>}
			{!readonly && (
				<Input
					value={name}
					onChangeText={(v) =>
						setName(v.toLowerCase().replace(/[^a-z0-9_-]/g, ""))
					}
					placeholder={t("admin.webhooks.name")}
					autoCapitalize="none"
					autoCorrect={false}
					autoFocus={!webhook}
					containerClassName="h-11 rounded-xl"
					className="text-sm"
				/>
			)}
			<Input
				value={url}
				onChangeText={setUrl}
				editable={!readonly}
				placeholder={t("admin.webhooks.url")}
				autoCapitalize="none"
				autoCorrect={false}
				keyboardType="url"
				containerClassName="mt-3 h-11 rounded-xl"
				className="text-sm"
			/>
			{webhook && (
				<View className="mt-2">
					<SubP>{`${t("admin.webhooks.table.lastDelivery")}: ${webhook.lastDeliveredAt ? relativeTime(webhook.lastDeliveredAt, i18n.language) : "-"}`}</SubP>
					{webhook.lastError && (
						<SubP className="text-rose-600 dark:text-rose-300">
							{webhook.lastError}
						</SubP>
					)}
				</View>
			)}
			<SubP className="mt-5 mb-2 text-xs font-semibold tracking-widest uppercase">
				{t("admin.webhooks.kinds")}
			</SubP>
			<View className="flex-row flex-wrap gap-2">
				<Chip
					size="small"
					label={t("admin.webhooks.allKinds")}
					outline={!!selected.length}
					href={null}
					onPress={readonly ? undefined : () => setSelected([])}
				/>
				{kinds.map((x) => (
					<Chip
						key={x}
						size="small"
						label={x}
						outline={!selected.includes(x)}
						href={null}
						onPress={
							readonly
								? undefined
								: () =>
										setSelected((s) =>
											s.includes(x) ? s.filter((k) => k !== x) : [...s, x],
										)
						}
					/>
				))}
			</View>
			{testResult && <P className="mt-2">{testResult}</P>}
			{error && <P className="mt-2 text-red-500">{error}</P>}
			<View className="-mx-6 mt-6 flex-row flex-wrap justify-end gap-2 border-t border-outline px-6 pt-5">
				{webhook && !readonly && (
					<Button
						text={t("misc.delete")}
						icon={Close}
						disabled={isDeleting}
						onPress={async () => {
							setError(null);
							try {
								await deleteHook();
								close();
							} catch (e) {
								setError((e as KyooError).message);
							}
						}}
						variant="danger"
						className="min-w-24 sm:mr-auto"
					/>
				)}
				{webhook && (
					<Button
						text={t("admin.webhooks.test")}
						icon={Send}
						disabled={isTesting}
						onPress={async () => {
							setError(null);
							setTestResult(null);
							try {
								const ret = await test();
								if (ret.error) {
									setTestResult(
										t("admin.webhooks.testFailed", { error: ret.error }),
									);
								} else {
									setTestResult(
										t("admin.webhooks.testOk", { status: ret.status }),
									);
								}
							} catch (e) {
								setError((e as KyooError).message);
							}
						}}
						variant="outline"
						className="min-w-24"
					/>
				)}
				{readonly ? (
					<Button
						text={t("misc.close")}
						onPress={close}
						variant="outline"
						className="min-w-24"
					/>
				) : (
					<>
						<Button
							text={t("misc.cancel")}
							onPress={close}
							variant="outline"
							className="min-w-24"
						/>
						<Button
							text={webhook ? t("misc.save") : t("admin.webhooks.create")}
							disabled={isPending || !name || !url}
							onPress={async () => {
								setError(null);
								const body = {
									name: name !== webhook?.name ? name : undefined,
									url: url !== webhook?.url ? url : undefined,
									kinds: selected.length ? selected : null,
								};
								try {
									await mutate(body);
									close();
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

export const AdminWebhooksPage = () => {
	const { t } = useTranslation();
	const [popup, setPopup] = useState<Webhook | "create" | null>(null);
	const padding = useBreakpointValue({ xs: rem(2), md: rem(8) });
	const close = () => setPopup(null);

	return (
		<NeedPermission permission="webhooks.read">
			<InfiniteFetch
				query={AdminWebhooksPage.query()}
				layout={{
					layout: "vertical",
					numColumns: 1,
					size: rem(16),
					gap: 0,
				}}
				contentContainerStyle={{ paddingLeft: padding, paddingRight: padding }}
				Header={<WebhooksHeader create={() => setPopup("create")} />}
				Footer={<WebhooksFooter />}
				Render={({ item }) => (
					<WebhookRow webhook={item} open={() => setPopup(item)} />
				)}
				Loader={() => <WebhookRow.Loader />}
				Empty={
					<EmptyView className="bg-card" message={t("admin.webhooks.empty")} />
				}
			/>
			{popup && (
				<WebhookPopup
					webhook={popup === "create" ? null : popup}
					close={close}
				/>
			)}
		</NeedPermission>
	);
};

AdminWebhooksPage.query = (): QueryIdentifier<Webhook> => ({
	schema: Webhook,
	path: ["api", "webhooks"],
	infinite: true,
});
