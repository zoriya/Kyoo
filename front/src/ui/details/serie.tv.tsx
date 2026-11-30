import { useQueryState } from "~/utils";
import { SeasonsRow } from "./seasons";
import { DetailsRow, TvDetails } from "./tv";

export const SerieDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	return (
		<TvDetails kind="serie" slug={slug}>
			{(serie) =>
				serie.kind === "serie" && (
					<DetailsRow>
						<SeasonsRow serie={serie} />
					</DetailsRow>
				)
			}
		</TvDetails>
	);
};
