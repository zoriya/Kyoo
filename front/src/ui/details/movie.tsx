import { View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Container } from "~/primitives";
import { useQueryState } from "~/utils";
import { useHeroHeight } from "../hero";
import { HeaderBackground, useScrollNavbar } from "../navbar";
import { Header } from "./header";
import { Staff } from "./staff";

export const MovieDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	const insets = useSafeAreaInsets();
	const { scrollHandler, headerProps } = useScrollNavbar({
		imageHeight: useHeroHeight(),
	});

	return (
		<>
			<HeaderBackground {...headerProps} />
			<View className="flex-1">
				<Animated.ScrollView
					onScroll={scrollHandler}
					scrollEventThrottle={16}
					snapToAlignment="item"
					contentContainerStyle={{ paddingBottom: insets.bottom }}
				>
					<Header kind="movie" slug={slug} />
					<Container className="mb-4">
						<Staff kind="movie" slug={slug} layout={Staff.layout} />
					</Container>
				</Animated.ScrollView>
			</View>
		</>
	);
};
