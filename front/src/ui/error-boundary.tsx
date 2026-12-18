import { type ErrorBoundaryProps, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { KyooError } from "~/models";
import { RetryableError } from "~/models/retryable-error";
import { Button, H1, Modal, P } from "~/primitives";
import "~/global-styles";
import "~/fonts.web.css";
import { Header, SafeAreaProviderCompat } from "expo-router/react-navigation";
import { useResolveClassNames } from "uniwind";
import { canDownload } from "~/ui/downloads/download";
import { NavbarProfile, NavbarTitle } from "~/ui/navbar";

export function LayoutErrorBoundary({ error, retry }: ErrorBoundaryProps) {
	const { backgroundColor: navbar } = useResolveClassNames(
		"bg-card dark:bg-background",
	);

	return (
		<SafeAreaProviderCompat>
			<View className="flex-1">
				<Header
					title="Kyoo"
					headerTitle={() => <NavbarTitle />}
					headerRight={() => <NavbarProfile />}
					headerStyle={{ backgroundColor: navbar as string }}
				/>
				<ErrorView error={error} retry={retry} />
			</View>
		</SafeAreaProviderCompat>
	);
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
	return <ErrorView error={error} retry={retry} />;
}

export function ModalErrorBoundary({ error, retry }: ErrorBoundaryProps) {
	const { t } = useTranslation();
	return (
		<Modal title={t("errors.title")}>
			<ErrorView error={error} retry={retry} />
		</Modal>
	);
}

function ErrorView({ error, retry }: ErrorBoundaryProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const retryable = error instanceof RetryableError;

	return (
		<View className="flex-1 items-center justify-center p-4">
			<H1 className="mb-2 text-center text-xl">
				{retryable
					? t(`errors.${error.key}` as any, {
							// sent by the api with missing permission errors
							permission:
								(error.inner as KyooError | undefined)?.details?.required?.join(
									", ",
								) ?? "",
						})
					: t("errors.unknown")}
			</H1>
			<P className="my-2 text-center">
				{(retryable ? error.inner?.message : error.message) ??
					t("errors.unknown")}
			</P>
			{retryable && error.key === "offline" && (
				<P className="my-2 text-center">{t("errors.connection-tips")}</P>
			)}
			<Button
				className="mt-5"
				text={t("errors.try-again")}
				onPress={async () => {
					if (retryable) await error.retry?.();
					await retry();
				}}
				hasTVPreferredFocus
			/>
			{retryable && error.key === "offline" && canDownload && (
				<Button
					className="mt-2"
					text={t("downloads.see")}
					onPress={() => router.navigate("/downloads")}
				/>
			)}
		</View>
	);
}
