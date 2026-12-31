import { findPlugin } from "./plugin.ts";

/** Find in conversation, including the status announced to screen readers. */
export const messages = findPlugin.messages({
	en: {
		find: "Find in conversation",
		previous: "Previous match (Shift+Enter)",
		next: "Next match (Enter)",
		close: "Close find (Esc)",
		position: (current: number, total: number) => `${current} of ${total}`,
		none: "No results",
		loading: "Searching…",
		failed: "Couldn’t load messages",
		hidden: "Match not visible",
	},
});
