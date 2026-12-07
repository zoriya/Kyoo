import { LegendList } from "@legendapp/list/react-native";
import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import SearchIcon from "@material-symbols/svg-400/rounded/search-fill.svg";
import { type ComponentType, useMemo, useState } from "react";
import { type PressableProps, TextInput, View } from "react-native";
import type { QueryIdentifier } from "~/data";
import { cn } from "~/utils";
import { Checkbox } from "./checkbox";
import { ComboBoxItems } from "./combobox-items";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { Menu } from "./menu";
import { Skeleton } from "./skeleton";
import { P } from "./text";

type ComboBoxSingleProps<Data> = {
	multiple?: false;
	value: Data | null;
	values?: never;
	onValueChange: (item: Data | null) => void;
};

type ComboBoxMultiProps<Data> = {
	multiple: true;
	value?: never;
	values: Data[];
	onValueChange: (items: Data[]) => void;
};

type ComboBoxBaseProps<Data> = {
	searchPlaceholder?: string;
	query: (search: string) => QueryIdentifier<Data>;
	getKey: (item: Data) => string;
	getLabel: (item: Data) => string;
	getSmallLabel?: (item: Data) => string;
	placeholderCount?: number;
	label?: string;
	Trigger?: ComponentType<PressableProps>;
};

export type ComboBoxProps<Data> = ComboBoxBaseProps<Data> &
	(ComboBoxSingleProps<Data> | ComboBoxMultiProps<Data>);

export const ComboBox = <Data,>({
	label,
	value,
	values,
	onValueChange,
	query,
	getLabel,
	getSmallLabel,
	getKey,
	searchPlaceholder,
	placeholderCount = 4,
	multiple,
	Trigger,
}: ComboBoxProps<Data>) => {
	const [isOpen, setOpen] = useState(false);
	const [search, setSearch] = useState("");

	const selectedKeys = useMemo(() => {
		if (multiple) return new Set(values.map(getKey));
		return new Set(value !== null ? [getKey(value)] : []);
	}, [value, values, multiple, getKey]);

	const text = (multiple ? !values?.length : !value)
		? label
		: (multiple ? values : [value!])
				.sort((a, b) => getKey(a).localeCompare(getKey(b)))
				.map(getSmallLabel ?? getLabel)
				.join(", ");
	const DefaultTrigger = useMemo(
		() => (props: PressableProps) => (
			<ComboBoxTrigger accessibilityLabel={label} text={text} {...props} />
		),
		[label, text],
	);

	return (
		<Menu
			Trigger={Trigger ?? DefaultTrigger}
			title={label}
			scroll={false}
			isOpen={isOpen}
			setOpen={setOpen}
			onMenuClose={() => setSearch("")}
		>
			{() => (
				<>
					<View className="mx-4 mb-2 h-10 flex-row items-center gap-2 rounded-full bg-slate-400/15 px-3 tv:mx-8 tv:mb-3 tv:h-12">
						<Icon icon={SearchIcon} className="h-5 w-5" />
						<TextInput
							value={search}
							onChangeText={setSearch}
							placeholder={searchPlaceholder}
							textAlignVertical="center"
							className="h-full flex-1 py-0 font-sans text-base text-slate-600 outline-0 dark:text-slate-400"
						/>
					</View>
					<ComboBoxItems
						query={query}
						search={search}
						placeholderCount={placeholderCount}
					>
						{(data, onEndReached) => (
							<LegendList
								data={data}
								extraData={selectedKeys}
								estimatedItemSize={48}
								keyExtractor={(item: Data | null, index: number) =>
									item ? getKey(item) : `placeholder-${index}`
								}
								renderItem={({ item }: { item: Data | null }) =>
									item ? (
										<ComboBoxItem
											label={getLabel(item)}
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
								renderScrollComponent={(props) => (
									<Menu.ScrollView {...props} />
								)}
							/>
						)}
					</ComboBoxItems>
				</>
			)}
		</Menu>
	);
};

const ComboBoxTrigger = ({
	text,
	...props
}: { text?: string } & PressableProps) => (
	<PressableFeedback
		className={cn(
			"flex-row items-center justify-center overflow-hidden",
			"rounded-4xl border-3 border-accent p-1 outline-0",
			"group highlighted:bg-accent",
		)}
		{...props}
	>
		<View className="flex-row items-center px-6">
			<P className="text-center group-highlighted:text-slate-200">{text}</P>
			<Icon icon={ExpandMore} className="group-highlighted:fill-slate-200" />
		</View>
	</PressableFeedback>
);

const ComboBoxItem = ({
	label,
	selected,
	multiple,
	onSelect,
}: {
	label: string;
	selected: boolean;
	multiple?: boolean;
	onSelect: () => void;
}) => {
	return (
		<PressableFeedback
			onPress={onSelect}
			className={cn(
				"group h-12 w-full flex-row items-center gap-4 px-6 highlighted:bg-accent",
				"tv:mx-4 tv:w-auto tv:overflow-hidden tv:rounded-full",
			)}
		>
			{multiple ? (
				<Checkbox checked={selected} />
			) : (
				<Icon
					icon={Check}
					className={cn(
						"h-5 w-5 group-highlighted:fill-slate-200",
						!selected && "opacity-0",
					)}
				/>
			)}
			<P className="flex-1 group-highlighted:text-slate-200">{label}</P>
		</PressableFeedback>
	);
};

const ComboBoxItemLoader = () => {
	return (
		<View className="h-12 w-full flex-row items-center pr-6 pl-15">
			<Skeleton className="h-4 w-3/5" />
		</View>
	);
};
