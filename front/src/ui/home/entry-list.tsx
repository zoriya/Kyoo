import type { ComponentProps } from "react";
import { Platform, View } from "react-native";
import { InfiniteFetch } from "~/data";
import { useBreakpointMap } from "~/primitives";

export const EntryList = <Data,>(
	props: ComponentProps<typeof InfiniteFetch<Data>>,
) => {
	const { gap } = useBreakpointMap(props.layout);

	if (!Platform.isTV) return <InfiniteFetch {...props} />;

	const { Render, Loader } = props;
	return (
		<InfiniteFetch
			{...props}
			snapToAlignment="item"
			scrollAnimationDuration={300}
			Render={(p) => (
				<View scrollSnapOffset={gap}>
					<Render {...p} />
				</View>
			)}
			Loader={(p) => (
				<View scrollSnapOffset={gap}>
					<Loader {...p} />
				</View>
			)}
		/>
	);
};
