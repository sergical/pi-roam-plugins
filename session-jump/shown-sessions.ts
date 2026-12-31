// Which sessions the sidebar shows, from the top, read from its rows.
//
// Pi Roam's contract has no list of them. A plugin can walk the tree through the rail's model, but not the sessions
// Pinned draws (its list and its report to the tree are the coding plugin's own), nor what another plugin's section
// draws or hides (Projects lists sessions of its own and takes them out of the tree with a style rule). So this reads
// the `data-coding-*` attributes of the drawn rows. If a Pi Roam update renames them, no session has a number and the
// keys do nothing.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { NUMBERED } from "./commands.ts";

/** The rail; none while another app shows. It stays mounted while the sidebar is collapsed. */
export function railElement(): HTMLElement | null {
	return document.querySelector<HTMLElement>("[data-coding-rail]");
}

/** The first sessions `rail` shows, each once, whether or not the sidebar itself is collapsed. */
export function shownSessions(rail: HTMLElement): readonly WorkspaceId[] {
	const sessions = new Set<WorkspaceId>();
	for (const link of rail.querySelectorAll<HTMLAnchorElement>("a[data-coding-row]")) {
		const line = link.parentElement;
		// A session's row ends with its time (also under a status mark); a project's row doesn't.
		if (line === null || line.querySelector("[data-coding-session-time]") === null) continue;
		if (!shownWithin(line, rail)) continue;
		sessions.add(link.dataset.codingRow as WorkspaceId);
		if (sessions.size === NUMBERED) break;
	}
	return [...sessions];
}

/** Whether nothing from `element` up to `rail` is taken out of the layout. */
function shownWithin(element: HTMLElement, rail: HTMLElement): boolean {
	for (let at: HTMLElement | null = element; at !== null && at !== rail; at = at.parentElement)
		if (getComputedStyle(at).display === "none") return false;
	return true;
}

/** Scrolls the sidebar so `session`'s row is in view. */
export function revealSession(session: WorkspaceId): void {
	const link = railElement()?.querySelector(`a[data-coding-row="${CSS.escape(session)}"]`);
	link?.parentElement?.scrollIntoView({ block: "nearest" });
}
