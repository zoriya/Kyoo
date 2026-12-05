import type { ComponentProps } from "react";
import { Platform, View } from "react-native";
import { InfiniteFetch } from "~/data";
import { rem, useBreakpointMap } from "~/primitives";

export const CardRow = <Data,>(
	props: ComponentProps<typeof InfiniteFetch<Data>>,
) => {
	const { gap, size } = useBreakpointMap(props.layout);

	if (!Platform.isTV) return <InfiniteFetch {...props} />;

	const { Render, Loader } = props;
	const start = gap + rem(8);
	return (
		<InfiniteFetch
			{...props}
			snapToAlignment="item"
			drawDistance={size / 2}
			scrollAnimationDuration={300}
			contentContainerStyle={{ paddingLeft: start }}
			Render={(p) => (
				<View scrollSnapOffset={start} className="py-3">
					<Render {...p} />
				</View>
			)}
			Loader={(p) => (
				<View scrollSnapOffset={start} className="py-3">
					<Loader {...p} />
				</View>
			)}
		/>
	);
};
