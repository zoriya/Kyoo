import { useState } from "react";
import type { Entry, Serie } from "~/models";
import { SideMenu } from "~/primitives";
import { SerieEntries } from "~/ui/details/serie";
import { useQueryState } from "~/utils";

export const EntriesMenu = ({
	isOpen,
	onClose,
	serie,
	current,
	setStart,
}: {
	isOpen: boolean;
	onClose: () => void;
	serie: Serie;
	current?: Entry;
	setStart: (start: string | undefined) => void;
}) => {
	const [, setSlug] = useQueryState<string>("slug", undefined!);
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
				onPlay={(video) => {
					setStart(undefined);
					setSlug(video);
					onClose();
				}}
			/>
		</SideMenu>
	);
};
