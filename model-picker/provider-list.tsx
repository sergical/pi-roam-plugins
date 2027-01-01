import { BUILT_IN_PROVIDERS, builtInKindOf, type ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import {
	CheckIcon,
	ChevronRightIcon,
	ExpandMoreIcon,
	SearchIcon,
	useMessages,
	useNarrowViewport,
} from "@earendil-works/pi-roam/v1/web";
import { ProviderMark } from "@earendil-works/pi-roam/v1/web/providers";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { messages } from "./messages.ts";
import styles from "./model-picker.module.css";
import { type ModelKey, sameModel, useFavoriteModels } from "./use-favorite-models.ts";

function StarIcon({ filled }: { filled: boolean }) {
	return (
		<svg
			width="16"
			height="16"
			viewBox="0 0 24 24"
			aria-hidden="true"
			stroke="currentColor"
			strokeWidth="1.7"
			strokeLinejoin="round"
			fill={filled ? "currentColor" : "none"}
		>
			<path d="M12 2 15 8.6 22 9.4 16.8 14.3 18.2 21.5 12 18 5.8 21.5 7.2 14.3 2 9.4 9 8.6Z" />
		</svg>
	);
}

function AccountLogo({ account }: { account: ProviderRows }) {
	const builtIn = BUILT_IN_PROVIDERS.find(
		(p) => p.name === account.providerName || p.providerType === account.providerName,
	);
	const kind = builtIn && builtInKindOf(builtIn.providerType);
	return kind ? (
		<ProviderMark kind={kind.name} name={account.providerName} size="16px" />
	) : (
		<span aria-hidden="true" className={styles.initial}>
			{account.name.slice(0, 1).toUpperCase()}
		</span>
	);
}

function searchable(text: string) {
	return text
		.normalize("NFKD")
		.toLowerCase()
		.replace(/\p{M}/gu, "")
		.replace(/[^\p{L}\p{N}]/gu, "");
}

function providerCatalog(models: readonly ProviderRows[], current: ModelKey | null) {
	return models
		.filter((row) => row.models.length)
		.map((account) => ({
			account,
			entries: account.models
				.slice()
				.sort((a, b) => a.name.localeCompare(b.name))
				.map((info) => ({
					account,
					info,
					key: { provider: account.provider, model: info.model },
					words: [account.name, account.providerName, info.name, info.model].map(searchable),
				})),
		}))
		.sort(
			(a, b) =>
				Number(b.account.provider === current?.provider) - Number(a.account.provider === current?.provider) ||
				a.account.name.localeCompare(b.account.name),
		);
}

type ModelEntry = ReturnType<typeof providerCatalog>[number]["entries"][number];
type ProviderListProps = {
	models: readonly ProviderRows[];
	value: ModelKey | null;
	onPick: (key: ModelKey) => void;
	onNone: (() => void) | undefined;
	onAdd: (() => void) | undefined;
	returnFocus: (() => void) | undefined;
};

export function ProviderList({ models, value, onPick, onNone, onAdd, returnFocus }: ProviderListProps) {
	const { t } = useMessages(messages);
	const { favorites, editable, failed, toggleFavorite } = useFavoriteModels();
	const catalog = useMemo(() => providerCatalog(models, value), [models, value]);
	const [expanded, setExpanded] = useState(
		() => new Set(catalog.length === 1 ? catalog.map((group) => group.account.provider) : []),
	);
	const [query, setQuery] = useState("");
	const search = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLDivElement>(null);
	const narrow = useNarrowViewport();
	useEffect(() => {
		// The sheet focuses its frame. Let desktop users type immediately without opening a touch keyboard.
		if (!narrow || matchMedia("(pointer: coarse)").matches) return;
		const frame = requestAnimationFrame(() => search.current?.focus({ preventScroll: true }));
		return () => cancelAnimationFrame(frame);
	}, [narrow]);
	const terms = query.trim().split(/\s+/).map(searchable).filter(Boolean);
	const searching = terms.length > 0;
	const groups = searching
		? catalog
				.map((group) => ({
					...group,
					entries: group.entries.filter((entry) =>
						terms.every((term) => entry.words.some((word) => word.includes(term))),
					),
				}))
				.filter((group) => group.entries.length)
		: catalog;
	const firstResult = searching ? groups[0]?.entries[0] : undefined;
	const pinned = searching
		? []
		: favorites.flatMap(
				(key) =>
					catalog
						.find((group) => group.account.provider === key.provider)
						?.entries.find((entry) => sameModel(entry.key, key)) ?? [],
			);

	function moveFocus(target: EventTarget, step: 1 | -1) {
		if (!list.current) return;
		const choices = Array.from(list.current.querySelectorAll<HTMLButtonElement>("[data-choice]"));
		const index = choices.findIndex((button) => button === target || button.nextElementSibling === target);
		const next = index + step;
		if (next < 0) search.current?.focus();
		else choices[next]?.focus();
	}

	function navigate(event: KeyboardEvent) {
		if (event.nativeEvent.isComposing) return;
		if (event.key === "Escape" && returnFocus) queueMicrotask(returnFocus);
		if (event.key === "Enter" && event.target === search.current) {
			event.preventDefault();
			if (firstResult) onPick(firstResult.key);
		}
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			moveFocus(event.target, event.key === "ArrowDown" ? 1 : -1);
		}
	}

	function modelRow(entry: ModelEntry, pin = false) {
		const { account, info, key } = entry;
		const selected = sameModel(key, value);
		const saved = favorites.some((item) => sameModel(item, key));
		const label = `${info.name} (${account.name})`;
		return (
			<div className={styles.row} key={JSON.stringify(key)} data-current={selected}>
				<button
					type="button"
					data-choice=""
					data-providers-model={info.model}
					data-first-result={entry === firstResult ? "" : undefined}
					className={styles.choose}
					aria-label={label}
					title={`${account.name} · ${info.model}`}
					aria-current={selected}
					onClick={() => onPick(key)}
				>
					{pin && <AccountLogo account={account} />}
					<span className={styles.truncate}>{info.name}</span>
					{pin && <span className={styles.caption}>{account.name}</span>}
					{selected && <CheckIcon />}
				</button>
				<button
					type="button"
					className={styles.star}
					aria-label={t("favorite", label)}
					aria-pressed={saved}
					aria-disabled={!editable}
					onClick={(event) => {
						if (pin && editable && event.currentTarget === document.activeElement)
							moveFocus(event.currentTarget, 1);
						void toggleFavorite(key);
					}}
				>
					<StarIcon filled={saved} />
				</button>
			</div>
		);
	}
	return (
		<fieldset aria-label={t("model")} className={styles.panel} data-providers-models="" onKeyDown={navigate}>
			<label className={styles.search}>
				<SearchIcon />
				<input
					ref={search}
					type="search"
					data-providers-search=""
					aria-label={t("search")}
					placeholder={t("search")}
					value={query}
					onChange={(event) => {
						setQuery(event.currentTarget.value);
						list.current?.scrollTo(0, 0);
					}}
				/>
			</label>
			{failed && (
				<div role="alert" className={styles.error}>
					{t("saveError")}
				</div>
			)}
			<div className={styles.list} ref={list}>
				{onNone && !searching && (
					<button type="button" className={styles.heading} data-choice="" onClick={onNone}>
						{t("none")}
						{!value && <CheckIcon />}
					</button>
				)}
				{pinned.length > 0 && (
					<div className={styles.pinned}>
						<div className={styles.favorites}>
							{t("favorites")}
							<span>{pinned.length}</span>
						</div>
						{pinned.map((entry) => modelRow(entry, true))}
					</div>
				)}
				{groups.map(({ account, entries }) => {
					const open = searching || expanded.has(account.provider);
					const heading = (
						<>
							<AccountLogo account={account} />
							<span className={styles.truncate}>{account.name}</span>
							{account.providerName !== account.name && (
								<span className={styles.caption}>{account.providerName}</span>
							)}
							<span className={styles.count}>{entries.length}</span>
						</>
					);
					return (
						<div key={account.provider} data-providers-group={account.provider}>
							{searching ? (
								<div className={styles.heading}>{heading}</div>
							) : (
								<button
									type="button"
									className={styles.heading}
									data-choice=""
									aria-expanded={open}
									onClick={() => {
										const next = new Set(expanded);
										if (open) next.delete(account.provider);
										else next.add(account.provider);
										setExpanded(next);
									}}
								>
									{heading}
									{open ? <ExpandMoreIcon /> : <ChevronRightIcon />}
								</button>
							)}
							{open && entries.map((entry) => modelRow(entry))}
						</div>
					);
				})}
				{!groups.length && <div className={styles.empty}>{t(searching ? "missing" : "empty")}</div>}
				{!catalog.length && onAdd && (
					<button type="button" className={styles.heading} data-choice="" onClick={onAdd}>
						{t("add")}
					</button>
				)}
			</div>
		</fieldset>
	);
}
