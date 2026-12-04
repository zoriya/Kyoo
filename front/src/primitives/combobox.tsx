import { LegendList } from "@legendapp/list/react-native";
import Check from "@material-symbols/svg-400/rounded/check-fill.svg";
import ExpandMore from "@material-symbols/svg-400/rounded/keyboard_arrow_down-fill.svg";
import SearchIcon from "@material-symbols/svg-400/rounded/search-fill.svg";
import {
	type ComponentType,
	useCallback,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	KeyboardAvoidingView,
	Platform,
	Pressable,
	type PressableProps,
	TextInput,
	type TextInputInstance,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Portal } from "react-native-teleport";
import type { QueryIdentifier } from "~/data";
import { cn } from "~/utils";
import { ComboBoxItems } from "./combobox-items";
import { FocusTrap } from "./focus";
import { Icon } from "./icons";
import { PressableFeedback } from "./links";
import { MenuTitle } from "./menu";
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
	const close = useCallback(() => {
		setOpen(false);
		setSearch("");
	}, []);
	const inputRef = useRef<TextInputInstance>(null);
	const insets = useSafeAreaInsets();

	const selectedKeys = useMemo(() => {
		if (multiple) return new Set(values.map(getKey));
		return new Set(value !== null ? [getKey(value)] : []);
	}, [value, values, multiple, getKey]);

	return (
		<>
			{Trigger ? (
				<Trigger onPressIn={() => setOpen(true)} />
			) : (
				<PressableFeedback
					onPressIn={() => setOpen(true)}
					accessibilityLabel={label}
					className={cn(
						"flex-row items-center justify-center overflow-hidden",
						"rounded-4xl border-3 border-accent p-1 outline-0",
						"group highlighted:bg-accent",
					)}
				>
					<View className="flex-row items-center px-6">
						<P className="text-center group-highlighted:text-slate-200">
							{(multiple ? !values?.length : !value)
								? label
								: (multiple ? values : [value!])
										.sort((a, b) => getKey(a).localeCompare(getKey(b)))
										.map(getSmallLabel ?? getLabel)
										.join(", ")}
						</P>
						<Icon
							icon={ExpandMore}
							className="group-highlighted:fill-slate-200"
						/>
					</View>
				</PressableFeedback>
			)}
			{isOpen && (
				<Portal hostName="root">
					<Pressable
						onPress={close}
						tabIndex={-1}
						className="absolute inset-0 flex-1 bg-transparent"
					/>
					<KeyboardAvoidingView
						behavior="padding"
						className={cn(
							"absolute bottom-0 w-full self-center bg-popover px-safe sm:mx-safe-or-12 sm:max-w-2xl sm:px-0",
							"mt-20 max-h-[80vh] rounded-t-4xl pt-8",
							"xl:top-0 xl:right-0 xl:mt-0 xl:mr-0 xl:max-h-screen xl:rounded-l-4xl xl:rounded-tr-none xl:pt-safe-offset-10 xl:pr-safe",
						)}
					>
						<FocusTrap onBack={close} className="flex-1">
							{label && <MenuTitle text={label} />}
							<View
								className={cn(
									"mx-4 mb-2 flex-row items-center rounded-xl border border-accent p-1",
									"focus-within:border-2",
									"tv:mx-8 tv:mb-3 tv:h-12 tv:rounded-full tv:border-0 tv:bg-slate-50/10 tv:px-2",
								)}
							>
								<Icon icon={SearchIcon} className="mx-2" />
								<TextInput
									ref={inputRef}
									value={search}
									onChangeText={setSearch}
									placeholder={searchPlaceholder}
									// on tv, focusing an input opens a keyboard that hides the list
									autoFocus={!Platform.isTV}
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
										contentContainerStyle={{ paddingBottom: insets.bottom }}
										estimatedItemSize={48}
										keyExtractor={(item: Data | null, index: number) =>
											item ? getKey(item) : `placeholder-${index}`
										}
										renderItem={({ item }: { item: Data | null }) =>
											item ? (
												<ComboBoxItem
													label={getLabel(item)}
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
						</FocusTrap>
					</KeyboardAvoidingView>
				</Portal>
			)}
		</>
	);
};

const ComboBoxItem = ({
	label,
	selected,
	onSelect,
}: {
	label: string;
	selected: boolean;
	onSelect: () => void;
}) => {
	return (
		<PressableFeedback
			onPress={onSelect}
			className={cn(
				"group h-12 w-full flex-row items-center px-4 highlighted:bg-accent",
				"tv:mx-4 tv:w-auto tv:overflow-hidden tv:rounded-full",
			)}
		>
			{selected && (
				<Icon icon={Check} className="mx-6 group-highlighted:fill-slate-200" />
			)}
			<P
				style={{
					paddingLeft: selected ? 0 : 8 * 2 + 24,
				}}
				className="flex-1 group-highlighted:text-slate-200"
			>
				{label}
			</P>
		</PressableFeedback>
	);
};

const ComboBoxItemLoader = () => {
	return (
		<View className="h-12 w-full flex-row items-center px-4">
			<Skeleton className="ml-14 h-4 w-3/5" />
		</View>
	);
};
