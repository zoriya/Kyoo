import {
	Component,
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ReadyState } from "react-use-websocket";
import { RetryableError } from "~/models/retryable-error";
import { Button, P } from "~/primitives";
import { useToken } from "~/providers/account-context";
import { useWebsockets } from "./websockets";

const OfflineContext = createContext(false);

export const useIsOffline = () => useContext(OfflineContext);

export const OfflineProvider = ({ children }: { children: ReactNode }) => {
	const { apiUrl } = useToken();
	const { readyState } = useWebsockets({
		filterActions: [],
		enabled: apiUrl !== "",
	});
	const connected = readyState === ReadyState.OPEN;

	const [offline, setOffline] = useState(false);
	useEffect(() => {
		if (connected) {
			setOffline(false);
			return;
		}
		const timer = setTimeout(() => setOffline(true), 7_000);
		return () => clearTimeout(timer);
	}, [connected]);

	return (
		<OfflineContext.Provider value={offline}>
			{children}
		</OfflineContext.Provider>
	);
};

type BoundaryProps = {
	offline: boolean;
	resetKey?: string;
	fallback: (retry: () => void) => ReactNode;
	children: ReactNode;
};

class Boundary extends Component<BoundaryProps, { error?: unknown }> {
	state: { error?: unknown } = {};

	static getDerivedStateFromError(error: unknown) {
		return { error };
	}

	componentDidUpdate(prev: BoundaryProps) {
		if (!this.state.error) return;
		if (
			(prev.offline && !this.props.offline) ||
			prev.resetKey !== this.props.resetKey
		)
			this.setState({ error: undefined });
	}

	render() {
		const { error } = this.state;
		if (!error) return this.props.children;
		if (!(error instanceof RetryableError && error.key === "offline"))
			throw error;
		return this.props.fallback(() => this.setState({ error: undefined }));
	}
}

export const OfflineBoundary = (props: Omit<BoundaryProps, "offline">) => {
	const offline = useIsOffline();
	return <Boundary offline={offline} {...props} />;
};

export const OfflineView = ({ retry }: { retry: () => void }) => {
	const { t } = useTranslation();
	return (
		<View className="flex-1 items-center justify-center py-20">
			<P className="text-center">{t("errors.connection")}</P>
			<Button className="mt-4" text={t("errors.try-again")} onPress={retry} />
		</View>
	);
};
