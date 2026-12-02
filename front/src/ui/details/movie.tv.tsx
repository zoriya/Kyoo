import { useQueryState } from "~/utils";
import { TvDetails } from "./tv";
import { AboutSection, CastSection, PartOfSection } from "./tv-sections";

export const MovieDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	return (
		<TvDetails kind="movie" slug={slug}>
			{(movie) =>
				movie.kind === "movie" && (
					<>
						<CastSection kind="movie" show={movie} />
						<PartOfSection show={movie} />
						<AboutSection show={movie} />
					</>
				)
			}
		</TvDetails>
	);
};
