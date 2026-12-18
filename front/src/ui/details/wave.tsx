import type { ComponentProps, ReactNode } from "react";
import { View } from "react-native";
import { Path } from "react-native-svg";
import { Svg } from "~/primitives";
import { cn } from "~/utils";

export const SvgWave = ({
	vertical,
	className,
	...props
}: { vertical?: boolean; className?: string } & Omit<
	ComponentProps<typeof Svg>,
	"className"
>) => {
	return (
		<Svg
			width="100%"
			height="100%"
			viewBox={vertical ? "372.979 -612 52.771 612" : "0 372.979 612 52.771"}
			preserveAspectRatio="none"
			className={className}
			{...props}
		>
			<Path
				transform={vertical ? "rotate(-90)" : undefined}
				d="M0,375.175c68,-5.1,136,-0.85,204,7.948c68,9.052,136,22.652,204,24.777s136,-8.075,170,-12.878l34,-4.973v35.7h-612"
			/>
		</Svg>
	);
};

export const HeroWave = () => {
	return (
		<View className="absolute inset-x-0 top-75 h-16 overflow-hidden md:top-85 md:h-25 xl:top-112.75 xl:h-37.5">
			<View
				className="h-full w-full xl:w-[110%]"
				style={{ transform: [{ scaleX: -1 }] }}
			>
				<SvgWave className="fill-background" />
			</View>
		</View>
	);
};

export const WaveSection = ({
	className,
	waveClassName,
	flip,
	children,
}: {
	className: string;
	waveClassName: string;
	flip?: boolean;
	children: ReactNode;
}) => {
	return (
		<View>
			<View
				className="h-14 w-full md:h-22.5"
				style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
			>
				<SvgWave className={waveClassName} />
			</View>
			<View className={cn("-mt-px", className)}>{children}</View>
		</View>
	);
};
