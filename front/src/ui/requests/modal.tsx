import Add from "@material-symbols/svg-400/rounded/add_circle-fill.svg";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDLE } from "~/data";
import type { SearchMovie, SearchSerie } from "~/models";
import { Modal } from "~/primitives";
import { useQueryState } from "~/utils";
import { Header } from "../details/hero";
import { ImportStep, SearchStep } from "./search";
import { PickSeasons } from "./seasons";

export const RequestModal = () => {
	const { t } = useTranslation();
	const router = useRouter();
	const [serieParam] = useQueryState<string | undefined>("slug", undefined);
	const [serie, setSerie] = useState(serieParam);
	const [picked, setPicked] = useState<SearchMovie | SearchSerie | null>(null);
	const [attempt, setAttempt] = useState(0);
	const { data } = useDLE({
		...Header.query("serie", serie!),
		enabled: !!serie,
	});

	return (
		<Modal
			icon={Add}
			title={
				serie && data
					? t("requests.titleShow", { name: data.name })
					: t("requests.request")
			}
			// the search has its own scrolling list
			scroll={!!serie}
		>
			{serie ? (
				<PickSeasons
					slug={serie}
					onDone={() =>
						serieParam && router.canGoBack()
							? router.back()
							: router.replace(`/series/${serie}`)
					}
				/>
			) : picked ? (
				<ImportStep
					key={`${picked.id}-${attempt}`}
					show={picked}
					onBack={() => setPicked(null)}
					onRetry={() => setAttempt((x) => x + 1)}
					onSerie={setSerie}
				/>
			) : (
				<SearchStep onSelect={setPicked} />
			)}
		</Modal>
	);
};
