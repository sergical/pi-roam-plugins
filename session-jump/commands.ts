// The plugin's command. Its number is the key's args, as the pane grid's Go to tab has it, so the nine keys are one row in
// Keyboard shortcuts and each can be changed there. The number is required, so Cmd+K leaves the command out (it has
// Switch session… for that).

import { int } from "@earendil-works/pi-roam/v1";
import { type Command, KeyboardIcon } from "@earendil-works/pi-roam/v1/web";
import { messages } from "./messages.ts";
import { sessionJumpPlugin } from "./plugin.ts";

/** How many sessions have a number. */
export const NUMBERED = 9;

/** Opens the nth session the sidebar shows. The number row and the number pad give the same key names. */
export const GoToSession: Command<number> = {
	id: sessionJumpPlugin.id("go-to-session"),
	title: messages.message("goToSession"),
	icon: KeyboardIcon,
	args: int({ min: 1, max: NUMBERED }),
	keys: Array.from({ length: NUMBERED }, (_, at) => ({ key: `mod+${at + 1}`, args: at + 1 })),
};
