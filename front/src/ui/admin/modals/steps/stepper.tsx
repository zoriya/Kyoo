import { useTranslation } from "react-i18next";
import { Stepper } from "~/primitives";

export const LinkStepper = ({
	step,
	files,
	onBack,
}: {
	step: 0 | 1;
	files: boolean;
	onBack?: () => void;
}) => {
	const { t } = useTranslation();

	return (
		<Stepper
			steps={[
				t("admin.unmatched.step-show"),
				t(
					files
						? "admin.unmatched.step-files"
						: "admin.unmatched.step-episodes",
				),
			]}
			current={step}
			onPress={onBack}
			className="mx-6 mb-3"
		/>
	);
};
