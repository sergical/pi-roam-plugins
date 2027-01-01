import {
	type BlockNode,
	githubTags,
	type InlineNode,
	type ListItemNode,
	type PhrasingNode,
	parse,
	type TableCellNode,
	type TableRowNode,
} from "@earendil-works/elanor-markdown/core";
import { withAbortSignal } from "@earendil-works/pi-roam/v1";
import { INPUT_ENTRY, saidParts } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation, ChatEntry } from "@earendil-works/pi-roam/v1/sessions";
import { type ConversationView, type EntryRecord, useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import type { SessionPartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useMemo, useState } from "react";

type EntryId = EntryRecord["id"];
type Message = { entry: EntryId; text: string };
type MarkdownNode = BlockNode | InlineNode | PhrasingNode | ListItemNode | TableRowNode | TableCellNode;

// Use Pi's Markdown parser so a phrase can span emphasis, code or a link without matching the link's URL.
function words(node: MarkdownNode): string {
	switch (node.type) {
		case "text":
			return node.value;
		case "codeBlock":
		case "inlineCode":
			return node.code;
		case "mention":
			return `@${node.name}`;
		case "fileReference":
			return `@${node.place}:${node.path}`;
		case "image":
			return node.alt;
		case "table":
			return [node.head, ...node.body].map(words).join("\n");
		case "list":
		case "tableRow":
		case "listItem":
		case "blockquote":
			return node.children.map(words).join("\n");
		default:
			return "children" in node ? node.children.map(words).join("") : "\n";
	}
}

function messageText(entry: EntryRecord): string {
	if (ChatEntry.is(entry)) return entry.data.said;
	const message = entry.model?.[0];
	if (message?.role === "assistant" && entry.kind === "pi.assistant") {
		const markdown = message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n\n");
		return parse(markdown, { allowedTags: githubTags, breaks: true }).map(words).join("\n");
	}
	if (message?.role !== "user" || (entry.kind !== INPUT_ENTRY && entry.kind !== "pi.user")) return "";
	if (typeof message.content === "string") return message.content;
	// Drop Pi's sender block, chat digest and expanded mentions, just as the transcript does.
	const parts = entry.kind === INPUT_ENTRY ? saidParts(message.content, entry) : message.content;
	return parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n\n");
}

function messagesOf(entries: readonly EntryRecord[]): Message[] {
	return entries.flatMap((entry) => {
		const text = messageText(entry);
		return text ? [{ entry: entry.id, text }] : [];
	});
}

const empty: readonly Message[] = [];

/** Follow committed messages while searching. Page older text once per window, not per keystroke. */
export function useConversationText({ session, conversation }: SessionPartProps, searching: boolean) {
	const hold = useHeld(AgentConversation, searching ? { session, conversation } : undefined, ["view"]);
	const reader = hold.kind === "ready" ? hold.held.can.read : undefined;
	// The wire contract exposes Durable's conversation view and entries as unknown, with images replaced by references.
	const view = hold.kind === "ready" ? (hold.held.data.view as ConversationView | null) : null;
	const entries = view?.entries;
	const recent = useMemo(() => (entries ? messagesOf(entries) : empty), [entries]);
	const before = view?.before;
	const { overlap } = useAction(reader);
	const request = useMemo(() => (reader && before ? { reader, before } : undefined), [reader, before]);
	const [loaded, setLoaded] = useState<{ request: typeof request; older?: Message[] }>();
	useEffect(() => {
		if (!request) {
			setLoaded(undefined);
			return;
		}
		const abort = new AbortController();
		void overlap(async (ctx) => {
			const context = withAbortSignal(abort.signal, ctx);
			const pages: Message[][] = [];
			let maxEntry = request.before;
			for (;;) {
				const page = await request.reader.entries({ maxEntry, order: "descending", limit: 100 }, context);
				abort.signal.throwIfAborted();
				// Even a descending page is oldest first. The next bound is inclusive.
				const items = page.items as EntryRecord[];
				pages.push(messagesOf(items));
				if (!page.more || !items.length || items[0].id <= 1) return pages.reverse().flat();
				maxEntry = (items[0].id - 1) as EntryId;
			}
		}).then((result) => {
			if (!abort.signal.aborted) setLoaded({ request, older: result.kind === "done" ? result.value : undefined });
		});
		return () => abort.abort();
	}, [request, overlap]);
	const pending = request && loaded?.request !== request;
	const older = !request || pending ? empty : loaded?.older;
	const messages = useMemo(() => older?.concat(recent) ?? recent, [older, recent]);
	const loading = hold.kind === "loading" || pending;
	return { messages, loading, failed: !loading && (!reader || !view || !older) };
}

/** Each match is an occurrence within one message, independent of the row's markup or scroll position. */
export type ConversationMatch = { entry: EntryId; occurrence: number };

/** Literal find with Unicode case folding. Offsets in a rendered row remain UTF-16 offsets. */
export function findPattern(query: string) {
	return query ? new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu") : undefined;
}

/** Count occurrences independently within each message, in conversation order. */
export function findMatches(messages: readonly Message[], pattern: RegExp | undefined) {
	const matches: ConversationMatch[] = [];
	if (!pattern) return matches;
	for (const { entry, text } of messages) {
		let occurrence = 0;
		for (const _ of text.matchAll(pattern)) matches.push({ entry, occurrence: occurrence++ });
	}
	return matches;
}
