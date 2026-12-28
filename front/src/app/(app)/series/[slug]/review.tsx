import { ReviewModal } from "~/ui/admin/review";
import { NeedPermission } from "~/ui/need-permission";

export { ModalErrorBoundary as ErrorBoundary } from "~/ui/error-boundary";

export default function ReviewRoute() {
	return (
		<NeedPermission permission="requests.write">
			<ReviewModal kind="serie" />
		</NeedPermission>
	);
}
