import { BACKGROUND_CONTEXT } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import type { ModelId, ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { FavoriteModels } from "./plugin.ts";

export type ModelKey = { provider: ProviderId; model: ModelId };
export function sameModel(a: ModelKey, b: ModelKey | null) {
	return a.provider === b?.provider && a.model === b.model;
}

const fields = ["current"] as const;
export function useFavoriteModels() {
	const hold = useHeld(MyPreferences, { key: FavoriteModels.name }, fields);
	const [saving, setSaving] = useState(false);
	const [failed, setFailed] = useState(false);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	const favorites = current ? readPreferenceValue(FavoriteModels, current) : [];
	const editable = current?.version === FavoriteModels.version && !saving;
	async function toggleFavorite(key: ModelKey) {
		if (!editable || hold.kind !== "ready") return;
		const rest = favorites.filter((item) => !sameModel(item, key));
		const value = rest.length === favorites.length ? [...favorites, key] : rest;
		setFailed(false);
		setSaving(true);
		try {
			await hold.held.plain.set({ version: FavoriteModels.version, value }, BACKGROUND_CONTEXT);
		} catch {
			setFailed(true);
		} finally {
			setSaving(false);
		}
	}
	return { favorites, editable, failed, toggleFavorite };
}
