import { useTranslation } from "react-i18next";
import { Image, Platform, View } from "react-native";
import { Fetch, type QueryIdentifier } from "~/data";
import { AuthInfo } from "~/models/auth-info";
import { Button, HRP, Link, Skeleton } from "~/primitives";

export const OidcLogin = ({ apiUrl }: { apiUrl: string }) => {
	const { t } = useTranslation();

	return (
		<Fetch
			query={OidcLogin.query(apiUrl)}
			Render={(info) => (
				<>
					<View scrollSnapAlign="center" className="gap-2">
						{Object.entries(info.oidc).map(([id, provider], index) => (
							<Button
								as={Link}
								key={id}
								href={provider.connect}
								replace
								className="h-12 bg-white highlighted:bg-slate-100 native:highlighted:bg-slate-100"
								textClassName="font-semibold text-slate-900 dark:text-slate-900"
								hasTVPreferredFocus={index === 0}
								left={
									provider.logo ? (
										<Image
											source={{ uri: provider.logo }}
											className="mx-2 h-6 w-6"
											resizeMode="contain"
										/>
									) : null
								}
								text={t("login.via", { provider: provider.name })}
							/>
						))}
					</View>
					{Object.keys(info.oidc).length > 0 && (
						<HRP text={t("login.or-password")} />
					)}
				</>
			)}
			Loader={() => (
				<>
					<View className="gap-2">
						{[...Array(3)].map((_, i) => (
							<Button key={i}>
								<Skeleton />
							</Button>
						))}
					</View>
					<HRP text={t("login.or-password")} />
				</>
			)}
		/>
	);
};

OidcLogin.query = (apiUrl?: string): QueryIdentifier<AuthInfo> => ({
	path: ["auth", "info"],
	schema: AuthInfo,
	apiUrl,
	enabled: Platform.OS === "web" || !!apiUrl,
});
