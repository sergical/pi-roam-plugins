import { IconButton } from "@earendil-works/elanor-react";
import { CloseIcon, ExpandLessIcon, ExpandMoreIcon, SearchIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { SessionPartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useMemo, useState } from "react";
import { type ConversationMatch, findMatches, findPattern, useConversationText } from "./conversation-text.ts";
import styles from "./find-bar.module.css";
import { messages } from "./messages.ts";
import { revealMatch } from "./reveal-match.ts";

type FindProps = SessionPartProps & {
	transcript: HTMLElement;
	input: RefObject<HTMLInputElement | null>;
	close: (restore: boolean) => void;
};

/** One find bar per opening. The query and loaded text live only as long as the bar. */
export function FindBar(props: FindProps) {
	const { input, transcript, close } = props;
	const { t } = useMessages(messages);
	const [query, setQuery] = useState("");
	const [selection, setSelection] = useState({ index: 0 });
	const [revealed, setRevealed] = useState<ConversationMatch & { selection: typeof selection; hidden?: boolean }>();
	const history = useConversationText(props, !!query);
	const pattern = useMemo(() => findPattern(query), [query]);
	const matches = useMemo(() => findMatches(history.messages, pattern), [history.messages, pattern]);
	// When Pi trims its live window, keep the same hit while older pages reload, not a temporary recent hit.
	const previous = revealed?.selection === selection ? revealed : undefined;
	const count = history.loading ? 0 : matches.length;
	const current = history.loading ? previous : matches[selection.index];
	const entry = current?.entry;
	const occurrence = current?.occurrence;
	const dismiss = useEffectEvent(() => close(false));
	useLayoutEffect(() => {
		// The command menu restores composer focus in its own cleanup. Focus Find after that cleanup.
		queueMicrotask(() => {
			input.current?.focus({ preventScroll: true });
			input.current?.select();
		});
		const pane = transcript.closest("[data-attach-drop]") ?? transcript;
		function changedPane(event: FocusEvent) {
			if (event.target instanceof Node && !pane.contains(event.target)) dismiss();
		}
		document.addEventListener("focusin", changedPane);
		return () => document.removeEventListener("focusin", changedPane);
	}, [input, transcript]);
	// New messages can change the count without changing the selected hit. Leave the reader where they scrolled.
	useEffect(() => {
		if (!pattern || entry === undefined || occurrence === undefined) return;
		const match = { entry, occurrence, selection };
		setRevealed(match);
		return revealMatch(transcript, pattern, match, () => setRevealed({ ...match, hidden: true }));
	}, [transcript, entry, occurrence, pattern, selection]);
	function step(by: number) {
		if (!count) return;
		// A fresh selection lets Enter bring even a lone hit back after scrolling away.
		setSelection(({ index }) => ({ index: (index + count + by) % count }));
	}
	function status() {
		if (!query) return "";
		if (history.failed) return t("failed");
		if (history.loading) return t("loading");
		if (!current) return t("none");
		if (previous?.hidden && previous.entry === entry && previous.occurrence === occurrence) return t("hidden");
		return t("position", selection.index + 1, count);
	}
	return (
		<search
			className={styles.bar}
			aria-label={t("find")}
			onKeyDown={(event) => {
				if (event.nativeEvent.isComposing || event.defaultPrevented) return;
				if (event.key === "Escape") {
					event.preventDefault();
					close(true);
				} else if (event.key === "Enter" && event.target === input.current) {
					event.preventDefault();
					step(event.shiftKey ? -1 : 1);
				}
			}}
		>
			<div className={styles.field}>
				<SearchIcon />
				<input
					type="search"
					ref={input}
					aria-label={t("find")}
					placeholder={t("find")}
					autoComplete="off"
					autoCapitalize="off"
					autoCorrect="off"
					spellCheck={false}
					value={query}
					onChange={(event) => {
						setQuery(event.target.value);
						setSelection({ index: 0 });
					}}
				/>
				<output aria-live="polite">{status()}</output>
			</div>
			<IconButton aria-label={t("previous")} title={t("previous")} disabled={!count} onClick={() => step(-1)}>
				<ExpandLessIcon />
			</IconButton>
			<IconButton aria-label={t("next")} title={t("next")} disabled={!count} onClick={() => step(1)}>
				<ExpandMoreIcon />
			</IconButton>
			<IconButton aria-label={t("close")} title={t("close")} onClick={() => close(true)}>
				<CloseIcon />
			</IconButton>
		</search>
	);
}
