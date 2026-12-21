import { RemapModal } from "~/ui/admin";
import { NeedPermission } from "~/ui/need-permission";

export { ModalErrorBoundary as ErrorBoundary } from "~/ui/error-boundary";

export default function RemapRoute() {
	return (
		<NeedPermission permission="scanner.add">
			<RemapModal kind="movie" />
		</NeedPermission>
	);
}
