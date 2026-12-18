import { EntityMixin, Invalidate, schema } from "@data-client/rest";
import Devices from "@material-symbols/svg-400/outlined/devices.svg";
import Tv from "@material-symbols/svg-400/outlined/tv.svg";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { z } from "zod/v4";
import { Fetch, type QueryIdentifier, useMutation } from "~/data";
import type { KyooError } from "~/models";
import { typed } from "~/models/utils/utils";
import { Input, P, Skeleton } from "~/primitives";
import { cn, relativeTime, useQueryState } from "~/utils";
import { PrefButton, Preference, SettingsContainer } from "./base";

const session = z.object({
	id: z.string(),
	createdDate: z.coerce.date(),
	lastUsed: z.coerce.date(),
	device: z.string(),
	current: z.boolean(),
});
class Session extends EntityMixin(typed<z.infer<typeof session>>(class {}), {
	key: "Session",
}) {
	static parser = session.pipe(z.custom<Session>());
}
// the api answers a bare array, not a page
const Sessions = Object.assign(new schema.Array(Session), {
	parser: z.array(Session.parser),
});

const Device = z.object({ device: z.string().nullable() });

export const SessionsSettings = () => {
	const { t, i18n } = useTranslation();
	const [error, setError] = useState<string | null>(null);
	const { mutate: revokeSession, isPending } = useMutation((id: string) => ({
		method: "DELETE",
		path: ["auth", "sessions", id],
		optimisticSchema: new Invalidate(Session),
		optimistic: () => ({ id }),
	}));
	const { mutate: revokeOthers, isPending: isRevokingOthers } = useMutation(
		() => ({
			method: "DELETE",
			path: ["auth", "sessions"],
			invalidate: ["auth", "users", "me", "sessions"],
		}),
	);
	const revoke = async (action: () => Promise<unknown>) => {
		setError(null);
		try {
			await action();
		} catch (e) {
			setError((e as KyooError).message);
		}
	};

	return (
		<SettingsContainer title={t("settings.sessions.label")}>
			{!Platform.isTV && <DeviceLogin />}
			{error && <P className="mx-4 my-2 text-red-500">{error}</P>}
			<Fetch
				query={SessionsSettings.query()}
				Loader={() => (
					<Preference
						icon={Devices}
						label={<Skeleton className="w-24" />}
						description={<Skeleton className="h-4 w-28" />}
					/>
				)}
				Render={(sessions) => (
					<>
						{[...sessions]
							.sort(
								(a, b) => +b.current - +a.current || +b.lastUsed - +a.lastUsed,
							)
							.map((session, i) => (
								<View
									key={session.id}
									className={cn(i > 0 && "border-t border-outline")}
								>
									<Preference
										icon={Devices}
										label={session.device}
										description={
											session.current
												? t("settings.sessions.current")
												: t("settings.sessions.last-used", {
														date: relativeTime(session.lastUsed, i18n.language),
													})
										}
									>
										{!session.current && (
											<PrefButton
												text={t("settings.sessions.revoke")}
												disabled={isPending || isRevokingOthers}
												onPress={() => revoke(() => revokeSession(session.id))}
											/>
										)}
									</Preference>
								</View>
							))}
						{sessions.length > 2 && (
							<View className="items-end border-t border-outline px-5 py-3">
								<PrefButton
									text={t("settings.sessions.revoke-others")}
									disabled={isPending || isRevokingOthers}
									onPress={() => revoke(revokeOthers)}
									className="border border-rose-500/50 bg-transparent highlighted:bg-rose-500/15"
									textClassName="text-rose-600 dark:text-rose-300"
								/>
							</View>
						)}
					</>
				)}
			/>
		</SettingsContainer>
	);
};

const DeviceLogin = () => {
	const { t } = useTranslation();
	// opened from the qr code shown by a tv
	const [initialCode, setInitialCode] = useQueryState<string | undefined>(
		"code",
		undefined,
	);
	const [code, setCode] = useState(formatCode(initialCode ?? ""));
	const [status, setStatus] = useState<string | null>(null);
	const { mutate: approve, isPending } = useMutation((code: string) => ({
		method: "PATCH",
		path: ["auth", "device"],
		body: { code },
	}));

	const submit = async () => {
		setStatus(null);
		const ret = await approve(code).catch((e: KyooError) => {
			setStatus(
				e.status === 404 ? t("settings.sessions.device.invalid") : e.message,
			);
			return null;
		});
		if (!ret) return;
		setStatus(
			t("settings.sessions.device.success", {
				device:
					Device.parse(ret).device ?? t("settings.sessions.device.unknown"),
			}),
		);
		setCode("");
		if (initialCode) setInitialCode(undefined);
	};

	return (
		<Preference
			icon={Tv}
			label={t("settings.sessions.device.label")}
			description={status ?? t("settings.sessions.device.description")}
		>
			<Input
				value={code}
				onChangeText={(v) => setCode(formatCode(v))}
				onSubmitEditing={submit}
				placeholder="XXXX-XXXX"
				maxLength={9}
				autoCapitalize="characters"
				autoCorrect={false}
				autoFocus={!!initialCode}
				containerClassName="w-36 rounded-full py-1.5 pl-4"
				className="font-semibold tracking-widest"
			/>
			<PrefButton
				text={t("settings.sessions.device.login")}
				disabled={isPending || code.length !== 9}
				onPress={submit}
				className="bg-accent highlighted:bg-accent-highlight"
				textClassName="text-slate-50 dark:text-slate-50"
			/>
		</Preference>
	);
};

const formatCode = (code: string) => {
	const letters = code
		.toUpperCase()
		.replace(/[^A-Z]/g, "")
		.slice(0, 8);
	return letters.length > 4
		? `${letters.slice(0, 4)}-${letters.slice(4)}`
		: letters;
};

SessionsSettings.query = (): QueryIdentifier<Session[]> => ({
	path: ["auth", "users", "me", "sessions"],
	schema: Sessions,
});
