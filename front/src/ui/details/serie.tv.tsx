import { useQueryState } from "~/utils";
import { SeasonsRow } from "./seasons";
import {
	AboutSection,
	CastSection,
	DetailsRow,
	PartOfSection,
	TvDetails,
} from "./tv";

export const SerieDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	return (
		<TvDetails kind="serie" slug={slug}>
			{(serie) =>
				serie.kind === "serie" && (
					<>
						<DetailsRow>
							<SeasonsRow serie={serie} />
						</DetailsRow>
						<CastSection kind="serie" show={serie} />
						<PartOfSection show={serie} />
						<AboutSection show={serie} />
					</>
				)
			}
		</TvDetails>
	);
};
