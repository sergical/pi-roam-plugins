import { arr, obj, plugin } from "@earendil-works/pi-roam/v1";
import { ModelId, ProviderId } from "@earendil-works/pi-roam/v1/providers";

export const modelPickerPlugin = plugin("sergical.model-picker");
export const FavoriteModels = modelPickerPlugin.preference("favorites", {
	version: 1,
	schema: arr(obj({ provider: ProviderId, model: ModelId })),
	default: [],
});
