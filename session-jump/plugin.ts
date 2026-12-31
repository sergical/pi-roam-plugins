// The maker of the plugin's names, in a module that imports nothing of the plugin's, so every file may import it.

import { plugin } from "@earendil-works/pi-roam/v1";

export const sessionJumpPlugin = plugin("sergical.session-jump");
