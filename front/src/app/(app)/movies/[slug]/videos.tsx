import { RemapModal } from "~/ui/admin";
import { NeedPermission } from "~/ui/need-permission";

export { ModalErrorBoundary as ErrorBoundary } from "~/ui/error-boundary";

export default function VideosRoute() {
	return (
		<NeedPermission permission="core.write">
			<RemapModal kind="movie" edit />
		</NeedPermission>
	);
}
