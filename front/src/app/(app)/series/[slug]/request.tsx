import { NeedPermission } from "~/ui/need-permission";
import { RequestModal } from "~/ui/requests/modal";

export { ModalErrorBoundary as ErrorBoundary } from "~/ui/error-boundary";

export default function SerieRequestRoute() {
	return (
		<NeedPermission permission="requests.create">
			<RequestModal />
		</NeedPermission>
	);
}
