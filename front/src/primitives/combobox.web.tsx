import { LegendList } from "@legendapp/list/react-native";
import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import SearchIcon from "@material-symbols/svg-400/rounded/search-fill.svg";
import * as Popover from "@radix-ui/react-popover";
import { useMemo, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { cn } from "~/utils";
import { Checkbox } from "./checkbox";
import type { ComboBoxProps } from "./combobox";
import { ComboBoxItems } from "./combobox-items";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { arrowProps, InternalTrigger } from "./menu.web";
import { Skeleton } from "./skeleton";
import { P, SubP } from "./text";

export const ComboBox = <Data,>({
	label,
	searchPlaceholder,
	value,
	values,
	onValueChange,
	query,
	getKey,
	getLabel,
	getSmallLabel,
	getSubLabel,
	placeholderCount = 4,
	multiple,
	Trigger,
	disabled,
	contentClassName,
}: ComboBoxProps<Data>) => {
	const [isOpen, setOpen] = useState(false);
	const [search, setSearch] = useState("");

	const selectedKeys = useMemo(() => {
		if (multiple) return new Set(values.map(getKey));
		return new Set(value !== null ? [getKey(value as Data)] : []);
	}, [value, values, multiple, getKey]);

	return (
		<Popover.Root
			modal
			open={isOpen}
			onOpenChange={(open: boolean) => {
				setOpen(open);
				if (!open) setSearch("");
			}}
		>
			<Popover.Trigger aria-label={label} disabled={disabled} asChild>
				{Trigger ? (
					<InternalTrigger Component={Trigger} />
				) : (
					<InternalTrigger
						Component={Platform.OS === "web" ? "div" : PressableFeedback}
						className={cn(
							"group flex-row items-center justify-center overflow-hidden rounded-4xl",
							"border-2 border-accent p-1 outline-0 focus-within:bg-accent hover:bg-accent",
							"cursor-pointer",
						)}
					>
						<View className="flex-row items-center px-6">
							<P className="text-center group-focus-within:text-slate-200 group-hover:text-slate-200">
								{(multiple ? !values.length : !value)
									? label
									: (multiple ? values : [value!])
											.sort((a, b) => getKey(a).localeCompare(getKey(b)))
											.map(getSmallLabel ?? getLabel)
											.join(", ")}
							</P>
							<Icon
								icon={ExpandMore}
								className="group-focus-within:fill-slate-200 group-hover:fill-slate-200"
							/>
						</View>
					</InternalTrigger>
				)}
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					sideOffset={8}
					onOpenAutoFocus={(e: Event) => e.preventDefault()}
					className={cn(
						"z-10 w-80 max-w-[90vw] rounded-2xl border border-outline bg-white shadow-xl dark:bg-background",
						contentClassName,
					)}
				>
					{/* clip in a child, the content's overflow would clip the arrow */}
					<div
						className="flex flex-col overflow-hidden py-2"
						style={{
							maxHeight:
								"calc(var(--radix-popover-content-available-height) * 0.8)",
						}}
					>
						<P className="mx-6 mt-2 mb-3 font-headers text-lg font-semibold text-slate-900 dark:text-slate-100">
							{label}
						</P>
						<div className="mx-5 mb-2 flex h-10 shrink-0 flex-row items-center gap-2 rounded-full bg-card px-3">
							<Icon icon={SearchIcon} className="h-5 w-5 shrink-0" />
							<input
								type="text"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								placeholder={searchPlaceholder}
								// biome-ignore lint/a11y/noAutofocus: combobox search should auto-focus on open
								autoFocus
								className={cn(
									"w-full bg-transparent font-sans text-base outline-0",
									"text-slate-600 placeholder:text-slate-600/50 dark:text-slate-400 dark:placeholder:text-slate-400/50",
								)}
							/>
						</div>
						<ComboBoxItems
							query={query}
							search={search}
							placeholderCount={placeholderCount}
						>
							{(data, onEndReached) => (
								<LegendList
									data={data}
									extraData={selectedKeys}
									estimatedItemSize={40}
									keyExtractor={(item: Data | null, index: number) =>
										item ? getKey(item) : `placeholder-${index}`
									}
									renderItem={({ item }: { item: Data | null }) =>
										item ? (
											<ComboBoxItem
												label={getLabel(item)}
												subLabel={getSubLabel?.(item)}
												multiple={multiple}
												selected={selectedKeys.has(getKey(item))}
												onSelect={() => {
													if (!multiple) {
														onValueChange(item);
														setOpen(false);
														return;
													}

													if (!selectedKeys.has(getKey(item))) {
														onValueChange([...values, item]);
														return;
													}
													onValueChange(
														values.filter((v) => getKey(v) !== getKey(item)),
													);
												}}
											/>
										) : (
											<ComboBoxItemLoader />
										)
									}
									onEndReached={onEndReached}
									onEndReachedThreshold={0.5}
								/>
							)}
						</ComboBoxItems>
					</div>
					<Popover.Arrow {...arrowProps} />
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	);
};

const ComboBoxItem = ({
	label,
	subLabel,
	selected,
	multiple,
	onSelect,
}: {
	label: string;
	subLabel?: string | null;
	selected: boolean;
	multiple?: boolean;
	onSelect: () => void;
}) => {
	return (
		<Pressable
			onPress={onSelect}
			className={cn(
				"min-h-11 w-full flex-row items-center gap-3 px-6 py-2 outline-0 select-none",
				"hover:bg-slate-400/15 focus-visible:bg-slate-400/15",
			)}
		>
			{multiple ? (
				<Checkbox checked={selected} />
			) : (
				<Icon
					icon={Check}
					className={cn("h-5 w-5", !selected && "opacity-0")}
				/>
			)}
			<View className="shrink">
				<P className="wrap-anywhere text-slate-800 dark:text-slate-200">
					{label}
				</P>
				{subLabel && (
					<SubP numberOfLines={1} className="text-xs">
						{subLabel}
					</SubP>
				)}
			</View>
		</Pressable>
	);
};

const ComboBoxItemLoader = () => {
	return (
		<View className="h-11 w-full flex-row items-center pr-6 pl-14">
			<Skeleton className="h-4 w-3/5" />
		</View>
	);
};
