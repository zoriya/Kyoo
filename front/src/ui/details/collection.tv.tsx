import { Delayed } from "~/primitives";
import { useQueryState } from "~/utils";
import { TvDetails } from "./tv";
import { AboutSection, CollectionItems } from "./tv-sections";

export const CollectionDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	return (
		<TvDetails kind="collection" slug={slug}>
			{(collection) => (
				<>
					<CollectionItems collection={collection} />
					<Delayed delay={600}>
						<AboutSection show={collection} />
					</Delayed>
				</>
			)}
		</TvDetails>
	);
};
