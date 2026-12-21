import { MatchModal } from "~/ui/admin";
import { NeedPermission } from "~/ui/need-permission";

export { ModalErrorBoundary as ErrorBoundary } from "~/ui/error-boundary";

export default function MatchRoute() {
	return (
		<NeedPermission permission="scanner.add">
			<MatchModal />
		</NeedPermission>
	);
}
