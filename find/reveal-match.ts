import type { ConversationMatch } from "./conversation-text.ts";

// Elanor splits phrases across emphasis, links and syntax tokens. Keep the offsets into the actual text nodes;
// don't edit the DOM React owns, or use a Selection (it would take the caret from Find).
function matchRange(row: HTMLElement, pattern: RegExp, occurrence: number): Range | undefined {
	const body = row.querySelector("[data-transcript-markdown], [data-transcript-user]");
	if (!body) return;
	const nodes: { node: Text; start: number }[] = [];
	let text = "";
	const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (
			!(node instanceof Text) ||
			node.parentElement?.closest('time,button,[aria-hidden="true"],[data-transcript-sender]')
		)
			continue;
		nodes.push({ node, start: text.length });
		text += node.data;
	}
	for (const match of text.matchAll(pattern)) {
		if (occurrence-- !== 0) continue;
		const end = match.index + match[0].length;
		const first = nodes.findLast(({ start }) => start <= match.index)!;
		const last = nodes.findLast(({ start }) => start < end)!;
		const range = new Range();
		range.setStart(first.node, match.index - first.start);
		range.setEnd(last.node, end - last.start);
		return range;
	}
}

/** Ask Pi's paged list for one scroll anchor in this pane, then reveal the exact occurrence within the row. */
export function revealMatch(
	transcript: HTMLElement,
	pattern: RegExp,
	match: ConversationMatch,
	unavailable: () => void,
) {
	const scroller = transcript.querySelector<HTMLElement>("[data-transcript-scroller]");
	if (!scroller) return unavailable();
	const list = scroller;
	const anchor = `entry:${match.entry}`;
	let requested = false;
	let highlight: Highlight | undefined;
	let frame = 0;
	const observer = new MutationObserver(schedule);
	const timeout = window.setTimeout(() => {
		stop();
		unavailable();
	}, 5000);
	function stop() {
		observer.disconnect();
		window.clearTimeout(timeout);
		cancelAnimationFrame(frame);
		if (requested && list.dataset.restoring === "sergical-find") {
			if (list.dataset.scrollWanted === anchor) delete list.dataset.scrollWanted;
			delete list.dataset.restoring;
			requested = false;
		}
	}
	function schedule() {
		if (!frame) frame = requestAnimationFrame(show);
	}
	function holdPosition() {
		if (requested) return;
		requested = true;
		list.dataset.restoring = "sergical-find";
	}
	function show() {
		frame = 0;
		// Never take over a browser Back/Forward restoration already in progress.
		if (list.dataset.restoring !== "sergical-find") requested = false;
		if (!requested && (list.dataset.restoring !== undefined || list.dataset.scrollWanted !== undefined)) return;
		const row = list.querySelector<HTMLElement>(`[data-scroll-anchor="${anchor}"]`);
		if (!row) {
			if (list.dataset.scrollWanted === undefined) {
				holdPosition();
				list.dataset.scrollWanted = anchor;
			}
			return;
		}
		const toggle = row.querySelector<HTMLButtonElement>(
			'[data-transcript-user] button[aria-controls][aria-expanded="false"]',
		);
		if (toggle) {
			toggle.click();
			return;
		}
		const range = matchRange(row, pattern, match.occurrence);
		if (!range) return;
		const rect = range.getBoundingClientRect();
		if (!rect.height) return;
		const view = list.getBoundingClientRect();
		if (rect.top < view.top + 32 || rect.bottom > view.bottom - 32) {
			// Even a drawn row needs a restoration frame: a streaming answer can pin the list back to its end.
			const firstMove = !requested;
			holdPosition();
			list.scrollTop += rect.top - view.top + (rect.height - view.height) / 2;
			// Offscreen rows use content-visibility and Show more grows over several frames. The first scroll
			// can stop at the old end; finish once the line itself is in view.
			if (firstMove || (rect.height <= view.height && (rect.top < view.top || rect.bottom > view.bottom))) {
				schedule();
				return;
			}
		}
		// A long line of code can be clipped by its own horizontal scroller.
		for (let node = range.startContainer.parentElement; node && node !== row; node = node.parentElement) {
			if (node.scrollWidth <= node.clientWidth) continue;
			const box = node.getBoundingClientRect();
			if (rect.left < box.left || rect.right > box.right) node.scrollLeft += rect.left - box.left - 12;
		}
		stop();
		if (CSS.highlights) {
			highlight = new Highlight(range);
			CSS.highlights.set("sergical-find", highlight);
		}
	}
	observer.observe(list, {
		childList: true,
		characterData: true,
		subtree: true,
		attributes: true,
		attributeFilter: ["data-scroll-wanted", "data-scroll-wanted-at", "data-restoring", "aria-expanded"],
	});
	schedule();
	return () => {
		stop();
		if (highlight && CSS.highlights.get("sergical-find") === highlight) CSS.highlights.delete("sergical-find");
	};
}
