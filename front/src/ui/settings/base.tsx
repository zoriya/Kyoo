import {
	Children,
	type ComponentProps,
	Fragment,
	type ReactElement,
	type ReactNode,
} from "react";
import { type PressableProps, View } from "react-native";
import { useMutation } from "~/data";
import { User } from "~/models";
import { Button, FocusGroup, H2, Icon, P, SubP } from "~/primitives";
import { useAccount } from "~/providers/account-context";
import { cn, type Falsy } from "~/utils";

export const Preference = ({
	customIcon,
	icon,
	label,
	description,
	children,
	...props
}: {
	customIcon?: ReactElement | Falsy;
	icon: Icon;
	label: string | ReactElement;
	description?: string | ReactElement | null;
	children?: ReactNode;
}) => {
	return (
		<View
			className="flex-1 flex-row flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4"
			{...props}
		>
			<View className="min-w-56 shrink grow basis-56 flex-row items-center gap-4">
				{customIcon ?? (
					<View className="h-9 w-9 items-center justify-center rounded-full bg-slate-500/15">
						<Icon
							icon={icon}
							className="h-4.5 w-4.5 fill-link dark:fill-link"
						/>
					</View>
				)}
				<View className="shrink gap-0.5">
					<P className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">
						{label}
					</P>
					{description && (
						<SubP className="text-[13px] leading-5">{description}</SubP>
					)}
				</View>
			</View>
			<View className="ml-auto flex-row flex-wrap items-center justify-end gap-2">
				{children}
			</View>
		</View>
	);
};

// the secondary action of a preference row (edit, revoke...)
export const PrefButton = <AsProps = PressableProps>({
	className,
	textClassName,
	iconClassName,
	...props
}: ComponentProps<typeof Button<AsProps>>) => (
	<Button
		className={cn(
			"bg-slate-500/15 py-1.5 pr-4 pl-4 highlighted:bg-slate-500/30",
			className,
		)}
		textClassName={cn(
			"text-sm font-medium text-slate-900 dark:text-slate-100",
			textClassName,
		)}
		iconClassName={cn(
			"h-4 w-4 fill-slate-900 dark:fill-slate-100",
			iconClassName,
		)}
		{...(props as any)}
	/>
);

export const SettingsContainer = ({
	children,
	title,
	cardClassName,
	extra,
	extraTop,
	...props
}: {
	children: ReactNode;
	title: string;
	cardClassName?: string;
	extra?: ReactNode;
	extraTop?: ReactNode;
}) => {
	return (
		<View {...props}>
			<H2 className="mb-3 font-bold">{title}</H2>
			{extraTop}
			<View
				className={cn("overflow-hidden rounded-2xl bg-card", cardClassName)}
			>
				{Children.toArray(children)
					.filter((x) => x)
					.map((x, i) => (
						<Fragment key={i}>
							{i !== 0 && <View className="h-px bg-outline" />}
							<FocusGroup trapFocusLeft trapFocusRight scrollSnapAlign="center">
								{x}
							</FocusGroup>
						</Fragment>
					))}
			</View>
			{extra && (
				<FocusGroup trapFocusLeft trapFocusRight scrollSnapAlign="center">
					{extra}
				</FocusGroup>
			)}
		</View>
	);
};

type Settings = User["claims"]["settings"];
type SettingState<Setting extends keyof Settings> = readonly [
	Settings[Setting],
	(value: Settings[Setting]) => Promise<void>,
];

// `def` is used when there's no account. without it, `null` is returned instead.
export function useSetting<Setting extends keyof Settings>(
	setting: Setting,
): SettingState<Setting> | null;
export function useSetting<Setting extends keyof Settings>(
	setting: Setting,
	def: Settings[Setting],
): SettingState<Setting>;
export function useSetting<Setting extends keyof Settings>(
	setting: Setting,
	def?: Settings[Setting],
): SettingState<Setting> | null {
	const account = useAccount();
	const { mutate } = useMutation(
		(update: Partial<User["claims"]["settings"]>) => ({
			method: "PATCH",
			path: ["auth", "users", "me"],
			body: {
				claims: {
					settings: { ...account?.claims.settings, ...update },
				},
			},
			schema: User,
			optimistic: () => ({
				id: account?.id,
				claims: {
					...account?.claims,
					settings: { ...account?.claims.settings, ...update },
				},
			}),
		}),
	);

	const set = async (value: Settings[Setting]) => {
		if (!account) return;
		await mutate({ [setting]: value });
	};
	if (!account) return def === undefined ? null : [def, set];
	return [account.claims.settings[setting], set];
}
