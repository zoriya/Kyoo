import Username from "@material-symbols/svg-400/outlined/badge.svg";
import Mail from "@material-symbols/svg-400/outlined/mail.svg";
import Password from "@material-symbols/svg-400/outlined/password.svg";
import AccountCircle from "@material-symbols/svg-400/rounded/account_circle-fill.svg";
import Delete from "@material-symbols/svg-400/rounded/delete.svg";
import * as ImagePicker from "expo-image-picker";
import { type ComponentProps, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useMutation } from "~/data";
import { type KyooError, User } from "~/models";
import {
	Avatar,
	Button,
	type Icon,
	Input,
	P,
	Popup,
	useAlert,
} from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { useDeleteAccount } from "../login/logic";
import { PasswordInput } from "../login/password-input";
import { PrefButton, Preference, SettingsContainer } from "./base";

export const AccountSettings = () => {
	const account = useAccount()!;
	const [openPopup, setOpenPopup] = useState<
		"username" | "email" | "password" | null
	>(null);
	const close = () => setOpenPopup(null);
	const { t } = useTranslation();

	const { mutate: edit } = useMutation((update: Partial<User>) => ({
		method: "PATCH",
		path: ["auth", "users", "me"],
		body: update,
		schema: User,
		optimistic: () => ({ id: account.id, ...update }),
	}));

	const { mutate: editPassword } = useMutation(
		(body: { oldPassword: string; newPassword: string }) => ({
			method: "PATCH",
			path: ["auth", "users", "me", "password"],
			body,
			invalidate: ["auth", "users", "me"],
		}),
	);

	const { mutate: editLogo } = useMutation((formData: FormData | null) => ({
		method: formData ? "POST" : "DELETE",
		path: ["auth", "users", "me", "logo"],
		body: formData ?? undefined,
	}));

	return (
		<SettingsContainer title={t("settings.account.label")}>
			<Preference icon={Username} label={t("settings.account.username.label")}>
				<P numberOfLines={1} className="shrink text-sm">
					{account.username}
				</P>
				<PrefButton
					text={t("misc.edit")}
					onPress={() => setOpenPopup("username")}
				/>
			</Preference>
			<Preference
				icon={AccountCircle}
				customIcon={
					<Avatar
						account={account}
						placeholder={account.username}
						className="h-9 w-9 justify-center"
					/>
				}
				label={t("settings.account.avatar.label")}
				description={t("settings.account.avatar.description")}
			>
				<PrefButton
					text={t("misc.edit")}
					onPress={async () => {
						const img = await ImagePicker.launchImageLibraryAsync({
							mediaTypes: "images",
							allowsEditing: true,
							aspect: [1, 1],
							shape: "oval",
							quality: 0,
							base64: true,
						});
						if (img.canceled || img.assets.length !== 1) return;
						const response = await fetch(img.assets[0].uri);
						const formData = new FormData();
						formData.append(
							"logo",
							await response.blob(),
							img.assets[0].fileName ?? "logo.jpg",
						);
						await editLogo(formData);
					}}
				/>
				<PrefButton
					text={t("misc.delete")}
					onPress={async () => {
						await editLogo(null);
					}}
				/>
			</Preference>
			<Preference icon={Mail} label={t("settings.account.email.label")}>
				<P numberOfLines={1} className="shrink text-sm">
					{account.email}
				</P>
				<PrefButton
					text={t("misc.edit")}
					onPress={() => setOpenPopup("email")}
				/>
			</Preference>
			<Preference
				icon={Password}
				label={t("settings.account.password.label")}
				description={t("settings.account.password.description")}
			>
				<PrefButton
					text={t("misc.edit")}
					onPress={() => setOpenPopup("password")}
				/>
			</Preference>
			{openPopup === "username" && (
				<ChangePopup
					icon={Username}
					autoComplete="username-new"
					label={t("settings.account.username.label")}
					inital={account.username}
					apply={(v) => edit({ username: v })}
					close={close}
				/>
			)}
			{openPopup === "email" && (
				<ChangePopup
					icon={Mail}
					autoComplete="email"
					label={t("settings.account.email.label")}
					inital={account.email}
					apply={(v) => edit({ email: v })}
					close={close}
				/>
			)}
			{openPopup === "password" && (
				<ChangePasswordPopup
					icon={Password}
					label={t("settings.account.password.label")}
					hasPassword={account.hasPassword}
					apply={async (op, np) =>
						await editPassword({ oldPassword: op, newPassword: np })
					}
					close={close}
				/>
			)}
		</SettingsContainer>
	);
};

const ChangePopup = ({
	label,
	icon,
	inital,
	autoComplete,
	apply,
	close,
}: {
	label: string;
	icon: Icon;
	inital: string;
	autoComplete: ComponentProps<typeof Input>["autoComplete"];
	apply: (v: string) => Promise<unknown>;
	close: () => void;
}) => {
	const { t } = useTranslation();
	const [value, setValue] = useState(inital);
	const [error, setError] = useState<string | null>(null);

	return (
		<Popup title={label} icon={icon} close={close}>
			<Input
				autoComplete={autoComplete}
				value={value}
				onChangeText={(v) => setValue(v)}
			/>
			{error && <P className="text-red-500">{error}</P>}
			<View className="flex-row gap-2 self-end">
				<Button
					text={t("misc.cancel")}
					onPress={() => close()}
					className="min-w-24"
				/>
				<Button
					text={t("misc.edit")}
					onPress={async () => {
						try {
							await apply(value);
							close();
						} catch (e) {
							setError((e as KyooError).message);
						}
					}}
					className="min-w-24"
				/>
			</View>
		</Popup>
	);
};

const ChangePasswordPopup = ({
	label,
	icon,
	hasPassword,
	apply,
	close,
}: {
	label: string;
	icon: Icon;
	hasPassword: boolean;
	apply: (oldPassword: string, newPassword: string) => Promise<unknown>;
	close: () => void;
}) => {
	const { t } = useTranslation();
	const [oldValue, setOldValue] = useState("");
	const [newValue, setNewValue] = useState("");
	const [error, setError] = useState<string | null>(null);

	return (
		<Popup title={label} icon={icon} close={close}>
			{hasPassword && (
				<PasswordInput
					autoComplete="current-password"
					value={oldValue}
					onChangeText={(v) => setOldValue(v)}
					placeholder={t("settings.account.password.oldPassword")}
					containerClassName="my-1"
				/>
			)}
			<PasswordInput
				autoComplete="new-password"
				value={newValue}
				onChangeText={(v) => setNewValue(v)}
				placeholder={t("settings.account.password.newPassword")}
				containerClassName="my-1"
			/>
			{error && <P className="text-red-500">{error}</P>}
			<View className="my-1 flex-row gap-2 self-end">
				<Button
					text={t("misc.cancel")}
					onPress={() => close()}
					className="min-w-24"
				/>
				<Button
					text={t("misc.edit")}
					onPress={async () => {
						try {
							await apply(oldValue, newValue);
							close();
						} catch (e) {
							setError((e as KyooError).message);
						}
					}}
					className="min-w-24"
				/>
			</View>
		</Popup>
	);
};

export const DangerZone = () => {
	const { t } = useTranslation();
	const alert = useAlert();
	const deleteAccount = useDeleteAccount();

	return (
		<SettingsContainer
			title={t("settings.danger.label")}
			cardClassName="border border-rose-500/40"
		>
			<Preference
				icon={Delete}
				label={t("login.delete")}
				description={t("settings.danger.description")}
			>
				<PrefButton
					text={t("login.delete")}
					onPress={() =>
						alert({
							title: t("login.delete"),
							message: t("login.delete-confirmation"),
							buttons: [
								{ text: t("misc.cancel"), style: "cancel" },
								{
									text: t("misc.delete"),
									onPress: deleteAccount,
									style: "destructive",
								},
							],
						})
					}
					className="border border-rose-500/60 bg-transparent highlighted:bg-rose-500/15"
					textClassName="text-rose-600 dark:text-rose-300"
				/>
			</Preference>
		</SettingsContainer>
	);
};
