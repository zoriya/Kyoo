import { type ComponentProps, type ReactElement, Suspense } from "react";
import { InfiniteView } from "./fetch-infinite";
import { OfflineBoundary, OfflineView } from "./offline";

import { type QueryIdentifier, useFetch, useInfiniteFetch } from "./query";

const Inner = <Data,>({
	query,
	Render,
}: {
	query: QueryIdentifier<Data>;
	Render: (item: Data) => ReactElement | null;
}): ReactElement | null => {
	const data = useFetch(query);
	return Render(data);
};

export const Fetch = <Data,>({
	Loader,
	...props
}: ComponentProps<typeof Inner<Data>> & {
	Loader: () => ReactElement | null;
}): ReactElement | null => {
	return (
		<OfflineBoundary
			resetKey={JSON.stringify([props.query.path, props.query.params])}
			fallback={() => <Loader />}
		>
			<Suspense fallback={<Loader />}>
				<Inner {...props} />
			</Suspense>
		</OfflineBoundary>
	);
};

const InnerList = <Data, Type extends string = string>({
	query,
	...props
}: Omit<ComponentProps<typeof InfiniteView<Data, Type>>, "source"> & {
	query: QueryIdentifier<Data>;
}): ReactElement | null => {
	const source = useInfiniteFetch(query);
	return <InfiniteView source={source} {...props} />;
};

export const InfiniteFetch = <Data, Type extends string = string>({
	query,
	...props
}: ComponentProps<typeof InnerList<Data, Type>>): ReactElement | null => {
	if (!query.infinite)
		console.warn("A non infinite query was passed to an InfiniteFetch.");

	return (
		<OfflineBoundary
			resetKey={JSON.stringify([query.path, query.params])}
			fallback={(retry) => (
				<InfiniteView
					source={{
						items: [],
						fetchNextPage: () => false,
						hasNextPage: false,
						isFetching: false,
						refetch: retry,
						isRefetching: false,
					}}
					{...props}
					Empty={<OfflineView retry={retry} />}
				/>
			)}
		>
			<Suspense
				fallback={
					<InfiniteView
						source={{
							fetchNextPage: () => false,
							hasNextPage: false,
							isFetching: true,
							refetch: () => {},
							isRefetching: false,
						}}
						{...props}
					/>
				}
			>
				<InnerList query={query} {...props} />
			</Suspense>
		</OfflineBoundary>
	);
};
