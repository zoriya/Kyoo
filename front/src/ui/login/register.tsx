import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { useDLE } from "~/data";
import { A, Button, Input, P } from "~/primitives";
import { Field, FormHeader, FormPage } from "./form";
import { useLogin } from "./logic";
import { OidcLogin } from "./oidc";
import { PasswordInput } from "./password-input";
import { useLoginServer } from "./server-url";

export const RegisterPage = () => {
	const apiUrl = useLoginServer();
	const [email, setEmail] = useState("");
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [error, setError] = useState<string | undefined>(undefined);

	const router = useRouter();
	const { t } = useTranslation();
	const login = useLogin();
	const { data: info } = useDLE(OidcLogin.query(apiUrl));

	if (Platform.OS !== "web" && !apiUrl) return <Redirect href="/server" />;
	if (info?.allowRegister === false) {
		return (
			<FormPage apiUrl={apiUrl}>
				<FormHeader title={t("login.register")} />
				<P>
					{t(
						Object.values(info.oidc).length > 0
							? "login.register-disabled-oidc"
							: "login.register-disabled",
					)}
				</P>
				<OidcLogin apiUrl={apiUrl} />
				<A
					href="/login"
					className="self-center"
					textClassName="text-sm dark:text-purple-300"
				>
					{t("login.login")}
				</A>
			</FormPage>
		);
	}

	return (
		<FormPage apiUrl={apiUrl}>
			<FormHeader
				title={t("login.register-title")}
				description={t("login.register-description")}
				mode="register"
				apiUrl={apiUrl}
			/>
			<OidcLogin apiUrl={apiUrl} />
			<Field label={t("login.username")}>
				<Input
					autoComplete="username"
					onChangeText={(value) => setUsername(value)}
					autoFocus={Platform.isTV}
				/>
			</Field>
			<Field label={t("login.email")}>
				<Input autoComplete="email" onChangeText={(value) => setEmail(value)} />
			</Field>
			<Field label={t("login.password")}>
				<PasswordInput
					autoComplete="new-password"
					onChangeText={(value) => setPassword(value)}
				/>
			</Field>
			<Field label={t("login.confirm")}>
				<PasswordInput
					autoComplete="new-password"
					onChangeText={(value) => setConfirm(value)}
				/>
			</Field>
			{password !== confirm && (
				<P className="text-red-500 dark:text-red-500">
					{t("login.password-no-match")}
				</P>
			)}
			{error && <P className="text-red-500 dark:text-red-500">{error}</P>}
			<Button
				text={t("login.register")}
				disabled={password !== confirm}
				onPress={async () => {
					const { error } = await login("register", {
						email,
						username,
						password,
						apiUrl,
					});
					setError(error);
					if (error) return;
					router.replace("/");
				}}
				className="h-12 shadow-lg shadow-accent/40"
			/>
		</FormPage>
	);
};
