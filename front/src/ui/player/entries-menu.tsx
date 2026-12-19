import { useState } from "react";
import type { Entry, Serie } from "~/models";
import { SideMenu } from "~/primitives";
import { SerieEntries } from "~/ui/details/serie";

export const EntriesMenu = ({
	isOpen,
	onOpen: _,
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
	const [season, setSeason] = useState(current?.seasonNumber ?? 1);

	return (
		<SideMenu
			isOpen={isOpen}
			onClose={onClose}
			containerClassName="max-w-2xl bg-background"
		>
			<SerieEntries
				slug={serie.slug}
				name={serie.name}
				current={current?.id}
				season={season}
				setSeason={setSeason}
				search=""
				onPlay={onPlay}
			/>
		</SideMenu>
	);
};
