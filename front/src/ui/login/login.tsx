import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { useDLE } from "~/data";
import { A, Button, Input, P } from "~/primitives";
import { DeviceLoginPage } from "./device";
import { Field, FormHeader, FormPage } from "./form";
import { addGuestAccount, useLogin } from "./logic";
import { OidcLogin } from "./oidc";
import { PasswordInput } from "./password-input";
import { useLoginServer } from "./server-url";

export const LoginPage = () => {
	const apiUrl = useLoginServer();
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const params = useLocalSearchParams();
	const [error, setError] = useState(params.error as string | undefined);

	const { t } = useTranslation();
	const router = useRouter();
	const login = useLogin();
	const { data: info } = useDLE(OidcLogin.query(apiUrl));

	if (Platform.OS !== "web" && !apiUrl) return <Redirect href="/server" />;
	if (Platform.isTV && !params.form) return <DeviceLoginPage apiUrl={apiUrl} />;

	return (
		<FormPage apiUrl={apiUrl}>
			<FormHeader
				title={t("login.welcome")}
				description={t("login.welcome-description")}
				mode={info?.allowRegister !== false ? "login" : undefined}
				apiUrl={apiUrl}
			/>
			<OidcLogin apiUrl={apiUrl} />
			<Field label={t("login.username")}>
				<Input
					autoComplete="username"
					onChangeText={(value) => setUsername(value)}
					autoCapitalize="none"
					autoFocus={Platform.isTV}
				/>
			</Field>
			<Field label={t("login.password")}>
				<PasswordInput
					autoComplete="password"
					onChangeText={(value) => setPassword(value)}
				/>
			</Field>
			{error && <P className="text-red-500 dark:text-red-500">{error}</P>}
			<Button
				text={t("login.login")}
				onPress={async () => {
					const { error } = await login("login", {
						login: username,
						password,
						apiUrl,
					});
					setError(error);
					if (error) return;
					router.replace("/");
				}}
				className="h-12 shadow-lg shadow-accent/40"
			/>
			{info?.allowGuests && (
				<A
					href="/"
					replace
					onPress={() => addGuestAccount(apiUrl, info.guestClaims ?? {})}
					className="self-center"
					textClassName="text-sm dark:text-purple-300"
				>
					{t("login.guest")}
				</A>
			)}
		</FormPage>
	);
};
