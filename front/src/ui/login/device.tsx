import { useRouter } from "expo-router";
import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { z } from "zod/v4";
import { useDLE, useMutation } from "~/data";
import type { KyooError } from "~/models";
import { Button, Link, P } from "~/primitives";
import { getDisplayUrl } from "~/ui/navbar";
import { FormHeader, FormPage } from "./form";
import { addGuestAccount, device, useDeviceLogin } from "./logic";
import { OidcLogin } from "./oidc";

const DeviceCode = z.object({
	deviceCode: z.string(),
	userCode: z.string(),
	expiresIn: z.number(),
	interval: z.number(),
});

const useDeviceCode = (apiUrl: string) => {
	const { mutate: requestCode } = useMutation(() => ({
		method: "POST",
		apiUrl,
		authToken: null,
		path: ["auth", "device"],
		params: { device },
	}));
	const [code, setCode] = useState<z.infer<typeof DeviceCode> | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [failures, setFailures] = useState(0);

	const refresh = useEffectEvent(async () => {
		try {
			setCode(DeviceCode.parse(await requestCode()));
			setError(null);
		} catch (e) {
			setCode(null);
			setError((e as KyooError).message);
			setFailures((x) => x + 1);
		}
	});
	useEffect(() => {
		if (!code) {
			refresh();
			return;
		}
		const timer = setTimeout(refresh, code.expiresIn * 1000 - 5000);
		return () => clearTimeout(timer);
	}, [code]);
	// the server can't be reached yet (a tv starting before its network...)
	useEffect(() => {
		if (!failures) return;
		const timer = setTimeout(refresh, 5000);
		return () => clearTimeout(timer);
	}, [failures]);

	return { code, error, renew: () => refresh() };
};

export const DeviceLoginPage = ({ apiUrl }: { apiUrl: string }) => {
	const { t } = useTranslation();
	const router = useRouter();
	const [error, setError] = useState<string | null>(null);
	const { code, error: codeError, renew } = useDeviceCode(apiUrl);
	const deviceLogin = useDeviceLogin();
	const { data: info } = useDLE(OidcLogin.query(apiUrl));

	const poll = useEffectEvent(async () => {
		if (!code) return false;
		const ret = await deviceLogin(code.deviceCode, apiUrl);
		if (!ret.ok) {
			if (ret.error.status === 410) renew();
			else setError(ret.error.message);
			return false;
		}
		if (!ret.value) return false;
		router.replace("/");
		return true;
	});
	useEffect(() => {
		if (!code) return;
		const id = setInterval(async () => {
			if (await poll()) clearInterval(id);
		}, code.interval * 1000);
		return () => clearInterval(id);
	}, [code]);

	return (
		<FormPage apiUrl={apiUrl}>
			<FormHeader
				title={t("login.device.title")}
				description={t("login.device.instructions", {
					url: `${getDisplayUrl(apiUrl)}/settings`,
				})}
			/>
			<View className="h-28 items-center justify-center rounded-2xl bg-background">
				<P
					numberOfLines={1}
					className="font-headers text-3xl font-bold tracking-wider text-slate-900 dark:text-slate-50"
				>
					{code
						? `${code.userCode.slice(0, 4)}-${code.userCode.slice(4)}`
						: t("misc.loading")}
				</P>
			</View>
			{(error ?? codeError) && (
				<P className="text-red-500 dark:text-red-500">{error ?? codeError}</P>
			)}
			<View className="flex-row gap-3">
				<Button
					text={t("login.device.or-login")}
					as={Link}
					href="/login?form=true"
					className="bg-slate-500/20 px-6 highlighted:scale-105 highlighted:bg-slate-500/40 native:highlighted:bg-slate-500/40"
					hasTVPreferredFocus
				/>
				{info?.allowGuests && (
					<Button
						text={t("login.guest")}
						as={Link}
						href="/"
						replace
						onPress={() => addGuestAccount(apiUrl, info.guestClaims ?? {})}
						className="bg-slate-500/20 px-6 highlighted:scale-105 highlighted:bg-slate-500/40 native:highlighted:bg-slate-500/40"
					/>
				)}
			</View>
		</FormPage>
	);
};
