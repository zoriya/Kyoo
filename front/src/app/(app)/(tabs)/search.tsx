import { Redirect } from "expo-router";
import { Platform } from "react-native";
import { SearchPage } from "~/ui/search";

export { ErrorBoundary } from "~/ui/error-boundary";

export default function Search() {
	if (!Platform.isTV) return <Redirect href="/browse" />;
	return <SearchPage />;
}
