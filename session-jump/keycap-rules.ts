// The keycaps beside the sessions ("⌘1"), as style rules by session id: each stands over its row's time or status mark, in
// the cell that holds them, so what else the row shows (its access, ⋯ in a narrow window) keeps its place. Nothing here
// touches the elements React draws.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";

/** A session and its key as people write it on this device: "⌘1", "Ctrl+1". */
export type SessionKey = { readonly session: WorkspaceId; readonly key: string };

export function keycapRules(keys: readonly SessionKey[]): string {
	return keys
		.map(({ session, key }) => {
			// A row being renamed hides its link: no keycap beside its field.
			const link = `[data-coding-rail] a[data-coding-row="${CSS.escape(session)}"]:not([hidden])`;
			const cell = `${link} ~ * > :has(> [data-coding-status])`;
			return [
				`${cell}{display:grid;justify-items:end;align-items:center}`,
				`${cell} > *{grid-area:1/1;opacity:0!important}`,
				`${cell}::before{${KEYCAP}content:${JSON.stringify(key)}}`,
			].join("\n");
		})
		.join("\n");
}

/**
 * In the cell's one place, so a long key ("Ctrl+1") makes the cell as wide as it needs. The margin lets a short one
 * ("⌘1"), a little wider than a time, reach into the gap before the cell instead: no row moves for it.
 */
const KEYCAP =
	"grid-area:1/1;pointer-events:none;margin-inline-start:-0.3125rem;padding:0 0.25rem;border-radius:0.25rem;color:var(--semantic-color-text-primary);background:var(--semantic-color-background-fill-ghost-neutral-active);font:var(--semantic-typography-ui-tertiary);font-variant-numeric:tabular-nums;white-space:nowrap;";
