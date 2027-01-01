import { modelPickerPlugin } from "./plugin.ts";
export const messages = modelPickerPlugin.messages({
	en: {
		model: "Model",
		thinking: "Thinking",
		choose: "Choose model",
		none: "No model",
		loading: "Loading models…",
		search: "Search models and providers",
		favorites: "Favorites",
		empty: "No models available",
		missing: "No matching models",
		add: "Add a model provider",
		saveError: "Couldn’t save favorites. Try again.",
		unavailable: "Not available",
		favorite: (name: string) => `Favorite ${name}`,
	},
});
