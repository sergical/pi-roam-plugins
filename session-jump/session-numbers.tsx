// The plugin's part of the sidebar. It draws no element: mounted with the rail, it handles Go to session and, while the
// key's modifier is held, keeps the keycaps' style rules on the page. From the rail's place the keys work wherever the
// focus is in the coding app, and stand back in a dialog.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useCommand, useKeyMatch, useLinks, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { appleDevice, bindingsOf, Commands, commandsAt, KeyRules, keyLabel } from "@earendil-works/pi-roam/v1/web/kit";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { GoToSession } from "./commands.ts";
import { followHeldModifiers } from "./held-modifier.ts";
import { keycapRules, type SessionKey } from "./keycap-rules.ts";
import { railElement, revealSession, shownSessions } from "./shown-sessions.ts";

/** What shows while the modifier is held. */
type Held = { readonly sessions: readonly WorkspaceId[]; readonly keycaps: readonly SessionKey[] };

export function SessionNumbers() {
	const links = useLinks();
	const keys = useHeldKeys();
	const isNumberKey = useKeyMatch(GoToSession);
	// Read once as the keycaps show, so none moves off its session while someone reads it, though the list may.
	const [held, setHeld] = useState<Held>();
	useEffect(
		() =>
			followHeldModifiers(
				(event) => keys.some((key) => key.heldIn(event)),
				isNumberKey,
				(event) => {
					// No keycaps where the key would do nothing: with a dialog or the command menu open.
					const handled = commandsAt(document.activeElement).some(({ command }) => command === GoToSession.id);
					if (event === undefined || !handled) {
						setHeld(undefined);
						return;
					}
					const sessions = readSessions();
					const keycaps = sessions.flatMap((session, at) => {
						const key = keys.find((each) => each.number === at + 1 && each.heldIn(event));
						return key === undefined ? [] : [{ session, key: key.label }];
					});
					setHeld({ sessions, keycaps });
				},
			),
		[keys, isNumberKey],
	);
	useCommand(GoToSession, (number) => {
		const session = (held?.sessions ?? readSessions())[number - 1];
		if (session === undefined) return;
		links.open({ kind: "workspace", workspace: session });
		revealSession(session);
	});
	useStyleRules(useMemo(() => keycapRules(held?.keycaps ?? []), [held]));
	return null;
}

function readSessions(): readonly WorkspaceId[] {
	const rail = railElement();
	return rail === null ? [] : shownSessions(rail);
}

/** A number's key that starts with holding a modifier. */
type HeldKey = {
	readonly number: number;
	readonly label: string;
	/** Whether `event` has exactly the key's modifiers. */
	readonly heldIn: (event: KeyboardEvent) => boolean;
};

/** The numbers' keys in effect, the person's own first; those without a modifier or of two steps show no keycaps. */
function useHeldKeys(): readonly HeldKey[] {
	const commands = useRegistry(Commands);
	const rules = useRegistry(KeyRules);
	return useMemo(() => {
		const apple = appleDevice();
		return (bindingsOf(commands, rules, apple).byCommand.get(GoToSession.id) ?? []).flatMap(({ args, steps }) => {
			const [step] = steps;
			const meta = step.super || (apple && step.mod);
			const ctrl = step.ctrl || (!apple && step.mod);
			if (typeof args !== "number" || steps.length > 1 || !(meta || ctrl || step.alt)) return [];
			const heldIn = (event: KeyboardEvent) =>
				event.metaKey === meta &&
				event.ctrlKey === ctrl &&
				event.altKey === step.alt &&
				event.shiftKey === step.shift;
			return [{ number: args, label: keyLabel(steps, apple), heldIn }];
		});
	}, [commands, rules]);
}

/** Keeps `rules` on the page. A constructed sheet: the page's content policy takes no style element. */
function useStyleRules(rules: string): void {
	useLayoutEffect(() => {
		if (rules === "") return;
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(rules);
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [rules]);
}
