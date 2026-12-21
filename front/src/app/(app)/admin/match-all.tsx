import { MatchAllModal } from "~/ui/admin";
import { NeedPermission } from "~/ui/need-permission";

export { ModalErrorBoundary as ErrorBoundary } from "~/ui/error-boundary";

export default function MatchAllRoute() {
	return (
		<NeedPermission permission="scanner.add">
			<MatchAllModal />
		</NeedPermission>
	);
}
