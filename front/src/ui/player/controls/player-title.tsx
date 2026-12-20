import { useState } from "react";
import { View } from "react-native";
import type { KImage } from "~/models";
import { H2, Image, P } from "~/primitives";
import { cn } from "~/utils";

export const PlayerTitle = ({
	name,
	logo,
	entryNumber,
	entryName,
	compact,
	className,
}: {
	name?: string;
	logo?: KImage | null;
	entryNumber?: string;
	entryName?: string;
	compact?: boolean;
	className?: string;
}) => {
	const [ratio, setRatio] = useState(4);
	return (
		<View
			className={cn(
				"flex-row gap-4 tv:gap-5",
				compact ? "min-h-8 items-center" : "min-h-12 items-end tv:min-h-18",
				className,
			)}
			pointerEvents="none"
		>
			{logo ? (
				<Image
					src={logo}
					quality="medium"
					alt={name}
					contentFit="contain"
					contentPosition={compact ? "left center" : "left bottom"}
					onLoad={(e) => setRatio(e.source.width / e.source.height)}
					className={cn(
						"rounded-none bg-transparent",
						compact ? "h-8 max-w-32" : "h-12 max-w-48 tv:h-18 tv:max-w-72",
					)}
					style={{ aspectRatio: ratio }}
				/>
			) : (
				name &&
				name !== entryName && (
					<H2
						numberOfLines={1}
						className={cn(
							"max-w-80 shrink-0 font-headers font-bold text-slate-50 dark:text-slate-50",
							compact ? "text-xl" : "text-2xl",
						)}
					>
						{name}
					</H2>
				)
			)}
			<View className="shrink">
				{entryNumber ? (
					<P className="font-headers text-xs font-semibold tracking-widest text-slate-300 uppercase dark:text-slate-300">
						{entryNumber}
					</P>
				) : null}
				{entryName && (
					<H2
						numberOfLines={1}
						className="font-headers text-lg font-semibold text-slate-50 dark:text-slate-50 tv:text-2xl"
					>
						{entryName}
					</H2>
				)}
			</View>
		</View>
	);
};
