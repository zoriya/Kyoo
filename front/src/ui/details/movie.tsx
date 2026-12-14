import { View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Fetch } from "~/data";
import type { Movie } from "~/models";
import { useBreakpointValue } from "~/primitives";
import { useQueryState } from "~/utils";
import { HeaderBackground, useScrollNavbar } from "../navbar";
import { Footer } from "./about";
import { CollectionCard } from "./collection-card";
import { Header, Hero } from "./hero";
import { Staff } from "./staff";

export const MovieDetails = () => {
	const [slug] = useQueryState("slug", undefined!);
	const insets = useSafeAreaInsets();
	const { scrollHandler, headerProps } = useScrollNavbar({
		imageHeight: useBreakpointValue({ xs: 360, md: 440, xl: 600 }),
	});

	return (
		<View className="flex-1 bg-background web:bg-linear-to-b web:from-background web:from-50% web:to-elevated web:to-50%">
			<HeaderBackground {...headerProps} />
			<Animated.ScrollView
				onScroll={scrollHandler}
				scrollEventThrottle={16}
				contentContainerClassName="web:bg-linear-to-t web:from-elevated web:from-[2px] web:to-background web:to-[2px]"
			>
				<Fetch
					query={Header.query("movie", slug)}
					Render={(data) => {
						const movie = data as Movie;
						return (
							<View>
								<Hero data={movie} />
								{movie.collection ? (
									<View className="mt-10 w-full max-w-7xl self-center px-4 max-md:mt-6 md:px-10">
										<CollectionCard
											collection={movie.collection}
											current={movie.id}
										/>
									</View>
								) : null}
								<View className="h-10 md:h-14" />
								<Footer
									data={movie}
									staff={<Staff kind="movie" slug={movie.slug} />}
								/>
							</View>
						);
					}}
					Loader={() => <Hero.Loader />}
				/>
			</Animated.ScrollView>
		</View>
	);
};
