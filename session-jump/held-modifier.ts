// Follows whether a shortcut's modifier (Cmd by default) is held on its own, for long enough to mean it.

/** Longer than a quick Cmd+C or Cmd+K, in milliseconds. */
const SHOW_AFTER_MS = 200;

const MODIFIER_KEYS: ReadonlySet<string> = new Set(["Meta", "Control", "Alt", "Shift"]);

/**
 * Calls `onChange` with the press of a modifier once what is held is one `holds` accepts, for `SHOW_AFTER_MS` and with no
 * other key; and with nothing when it is let go, a key that `keeps` doesn't accept makes it another shortcut, a pointer is
 * pressed or the window loses the keyboard. After such a key the modifier has to be pressed again. Answers its stop.
 */
export function followHeldModifiers(
	holds: (event: KeyboardEvent) => boolean,
	keeps: (event: KeyboardEvent) => boolean,
	onChange: (held: KeyboardEvent | undefined) => void,
): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined;
	let shown = false;
	const end = () => {
		clearTimeout(timer);
		if (!shown) return;
		shown = false;
		onChange(undefined);
	};
	const pressed = (event: KeyboardEvent) => {
		if (!MODIFIER_KEYS.has(event.key)) {
			if (!keeps(event)) end();
			return;
		}
		if (event.repeat) return;
		end();
		if (!holds(event)) return;
		timer = setTimeout(() => {
			shown = true;
			onChange(event);
		}, SHOW_AFTER_MS);
	};
	const released = (event: KeyboardEvent) => {
		if (MODIFIER_KEYS.has(event.key)) end();
	};
	const listening = new AbortController();
	const { signal } = listening;
	window.addEventListener("keydown", pressed, { capture: true, signal });
	window.addEventListener("keyup", released, { capture: true, signal });
	window.addEventListener("pointerdown", end, { capture: true, signal });
	// Not in the capture phase: there the window also gets every element's blur, and a jump moves the focus.
	window.addEventListener("blur", end, { signal });
	return () => {
		listening.abort();
		end();
	};
}
