import { useEffect, useEffectEvent } from "react";
import { BackHandler, View } from "react-native";
import type { Entry, Serie } from "~/models";
import { SeasonsRow } from "~/ui/details/tv-seasons";

export const EntriesMenu = ({
	isOpen,
	onOpen,
	onClose,
	serie,
	current,
	onPlay,
}: {
	isOpen: boolean;
	onOpen: () => void;
	onClose: () => void;
	serie: Serie;
	current?: Entry;
	onPlay: (videoSlug: string) => void;
}) => {
	const back = useEffectEvent(() => {
		onClose();
		return true;
	});
	useEffect(() => {
		if (!isOpen) return;
		const sub = BackHandler.addEventListener("hardwareBackPress", () => back());
		return () => sub.remove();
	}, [isOpen]);

	if (!isOpen) {
		// down from the buttons lands here and opens the episodes
		return <View focusable onFocus={onOpen} className="h-1 w-full" />;
	}
	return (
		<View className="-mx-16 mt-6">
			<SeasonsRow
				serie={serie}
				current={current}
				focusInitial
				onPlay={onPlay}
			/>
		</View>
	);
};
