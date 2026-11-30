import { useQueryState } from "~/utils";
import { TvDetails } from "./tv";

export const SerieDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	return <TvDetails kind="serie" slug={slug} />;
};
