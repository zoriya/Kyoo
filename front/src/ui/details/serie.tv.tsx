import { Delayed } from "~/primitives";
import { useQueryState } from "~/utils";
import { DetailsRow, TvDetails } from "./tv";
import { SeasonsRow } from "./tv-seasons";
import { AboutSection, CastSection, PartOfSection } from "./tv-sections";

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
						<Delayed delay={600}>
							<CastSection kind="serie" show={serie} />
							<PartOfSection show={serie} />
							<AboutSection show={serie} />
						</Delayed>
					</>
				)
			}
		</TvDetails>
	);
};
