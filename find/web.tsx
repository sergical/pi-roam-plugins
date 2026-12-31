import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { type Command, command, createPortal, SearchIcon, useCommand } from "@earendil-works/pi-roam/v1/web";
import { usePaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import {
	type ComposerButtonProps,
	composerPart,
	type SessionPartProps,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { useRef, useState } from "react";
import { FindBar } from "./find-bar.tsx";
import { messages } from "./messages.ts";
import { findPlugin } from "./plugin.ts";

const FindInConversation: Command = {
	id: findPlugin.id("find-in-conversation"),
	title: messages.message("find"),
	icon: SearchIcon,
	keys: ["mod+f"],
};

export default defineFacet((_host, self) => {
	command(self, FindInConversation);
	composerPart(self, { slot: "below", part: findPlugin.id("find-bar"), component: FindBinding });
	self.contribute(Translations, messages.translations);
});

// One command handler per chat pane. No handler on the start screen, in a hidden tab or outside a conversation.
function FindBinding({ where, focus }: ComposerButtonProps) {
	const { session, conversation } = where;
	const shown = usePaneShown();
	if (!shown || session === undefined || conversation === undefined) return null;
	return (
		<ConversationFind
			key={`${session}/${conversation}`}
			session={session}
			conversation={conversation}
			focus={focus}
		/>
	);
}

function ConversationFind({ session, conversation, focus }: SessionPartProps & Pick<ComposerButtonProps, "focus">) {
	const [transcript, setTranscript] = useState<HTMLElement | "opening">();
	const input = useRef<HTMLInputElement>(null);
	const previous = useRef<Element | null>(null);
	useCommand(FindInConversation, () => {
		if (input.current) {
			input.current.focus();
			input.current.select();
		} else {
			previous.current = document.activeElement;
			setTranscript("opening");
		}
	});
	function close(restore: boolean) {
		setTranscript(undefined);
		if (!restore) return;
		const from = previous.current;
		if (from instanceof HTMLElement && from.isConnected && from !== document.body)
			from.focus({ preventScroll: true });
		if (!from || from === document.body || document.activeElement !== from) focus();
	}
	if (!transcript) return null;
	// Locate the transcript from this composer, never by a document-wide conversation ID (every session has a "1").
	// The marker only lives for the first layout. The empty composer slot then takes no space.
	if (transcript === "opening")
		return (
			<span
				hidden
				ref={(marker) => {
					if (!marker) return;
					const pane = marker.closest("[data-attach-drop]") ?? marker.closest("[data-command-scope]");
					const chat = pane?.querySelector<HTMLElement>(`[data-transcript="${CSS.escape(conversation)}"]`);
					setTranscript(chat ?? undefined);
				}}
			/>
		);
	return createPortal(
		<FindBar input={input} session={session} conversation={conversation} transcript={transcript} close={close} />,
		transcript,
	);
}
