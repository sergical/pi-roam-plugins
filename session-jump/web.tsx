// The plugin on the page: its command, and its part of the coding app's sidebar.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { command } from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { GoToSession } from "./commands.ts";
import { messages } from "./messages.ts";
import { sessionJumpPlugin } from "./plugin.ts";
import { SessionNumbers } from "./session-numbers.tsx";

export default defineFacet((_host, self) => {
	command(self, GoToSession);
	// Draws nothing: a section without a title takes no room while it is empty.
	self.contribute(CodingRailSections, [
		{ slot: "body", part: sessionJumpPlugin.id("numbers"), order: 95, component: SessionNumbers },
	]);
	self.contribute(Translations, messages.translations);
});
