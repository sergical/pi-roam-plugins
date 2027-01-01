import { Dropdown } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { THINKING_LEVELS } from "@earendil-works/pi-roam/v1/harness";
import { ModelProvider } from "@earendil-works/pi-roam/v1/providers";
import {
	AddThing,
	Components,
	componentOf,
	KeyboardArrowDownIcon,
	PickerShell,
	useMessages,
	usePopup,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { ModelPicker, type ModelPickerProps, shownChoice } from "@earendil-works/pi-roam/v1/web/providers";
import { useImperativeHandle, useRef, useState } from "react";
import { messages } from "./messages.ts";
import styles from "./model-picker.module.css";
import { ProviderList } from "./provider-list.tsx";
import { sameModel } from "./use-favorite-models.ts";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	self.contribute(Components, [componentOf(ModelPicker, FavoriteModelPicker, { replaces: true })]);
});

function FavoriteModelPicker({
	models,
	value,
	onChange,
	onNone,
	returnFocus,
	variant = "field",
	addProvidersAt,
	ref,
}: ModelPickerProps) {
	const { t } = useMessages(messages);
	const button = useRef<HTMLButtonElement>(null);
	const [adding, setAdding] = useState(false);
	const popup = usePopup();
	useImperativeHandle(models && onChange ? ref : undefined, () => ({ open: () => button.current?.click() }), []);
	if (!models)
		return (
			<span className={styles.trigger} data-variant={variant} data-providers-picker="loading">
				<span className={styles.truncate}>{t("loading")}</span>
			</span>
		);
	const account = models.find((row) => row.provider === value?.provider);
	const info = account?.models.find((item) => item.model === value?.model);
	const ghost = variant === "ghost";
	if (!onChange && ghost && !value && !models.some((row) => row.models.length)) return null;
	const name = value ? (info?.name ?? value.model) : t(onChange ? "choose" : "none");
	const detail = info ? account?.name : value && !ghost ? t("unavailable") : undefined;
	const label = detail ? `${name} (${detail})` : name;
	const content = (
		<>
			<span className={styles.truncate}>{name}</span>
			{detail && <span className={styles.detail}>({detail})</span>}
		</>
	);
	const model = onChange ? (
		<PickerShell
			title={t("model")}
			trigger={
				<button
					ref={button}
					type="button"
					data-providers-model-trigger=""
					data-providers-picker="pick"
					onClick={(event) => {
						if (returnFocus && event.currentTarget.ariaExpanded === "true") queueMicrotask(returnFocus);
					}}
					title={label}
					aria-label={`${t("model")}: ${label}`}
					className={styles.trigger}
					data-variant={variant}
				>
					{content}
					{!ghost && <KeyboardArrowDownIcon />}
				</button>
			}
		>
			{(close) => (
				<ProviderList
					models={models}
					value={value}
					returnFocus={returnFocus}
					onPick={(key) => {
						if (!sameModel(key, value)) onChange({ ...key, thinking: value?.thinking ?? "medium" });
						close();
						if (returnFocus) queueMicrotask(returnFocus);
					}}
					onNone={
						onNone
							? () => {
									if (value) onNone();
									close();
									if (returnFocus) queueMicrotask(returnFocus);
								}
							: undefined
					}
					onAdd={
						addProvidersAt
							? () => {
									close();
									setAdding(true);
								}
							: undefined
					}
				/>
			)}
		</PickerShell>
	) : (
		<span className={styles.trigger} data-variant={variant} data-providers-picker="read">
			{content}
		</span>
	);

	const level = value && (info?.reasoning ?? true) ? shownChoice(models, value).thinking : null;
	const thinking =
		level && value && onChange ? (
			<Dropdown.Root
				value={level}
				open={popup.open}
				onOpenChange={(open, details) => {
					popup.onOpenChange(open, details);
					if (!open && returnFocus && ["escape-key", "item-press", "trigger-press"].includes(details.reason))
						queueMicrotask(returnFocus);
				}}
				onValueChange={(next) => {
					if (next && next !== level) onChange({ ...value, thinking: next });
				}}
			>
				<Dropdown.Trigger
					data-providers-thinking=""
					aria-label={t("thinking")}
					className={styles.thinking}
					variant={ghost ? "ghost" : "default"}
					density={ghost ? "compact" : "default"}
				>
					<Dropdown.Value />
					{!ghost && <Dropdown.Icon />}
				</Dropdown.Trigger>
				<Dropdown.Portal>
					<Dropdown.Positioner>
						<Dropdown.Popup>
							<Dropdown.List>
								{(info?.thinkingLevels ?? THINKING_LEVELS).map((option) => (
									<Dropdown.Item key={option} value={option}>
										<Dropdown.ItemText>{option}</Dropdown.ItemText>
										<Dropdown.ItemIndicator />
									</Dropdown.Item>
								))}
							</Dropdown.List>
						</Dropdown.Popup>
					</Dropdown.Positioner>
				</Dropdown.Portal>
			</Dropdown.Root>
		) : (
			level
		);
	const controls = (
		<>
			{model}
			{thinking}
		</>
	);
	return (
		<>
			{variant === "rows" ? (
				<>
					<ValueRow label={t("model")} control={model} />
					{thinking && <ValueRow label={t("thinking")} control={thinking} />}
				</>
			) : ghost ? (
				controls
			) : (
				<div className={styles.field}>{controls}</div>
			)}
			{adding && addProvidersAt && (
				<AddThing
					workspace={addProvidersAt}
					kind={ModelProvider}
					onAdded={() => setAdding(false)}
					onClose={() => setAdding(false)}
				/>
			)}
		</>
	);
}
