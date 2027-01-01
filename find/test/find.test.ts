import assert from "node:assert/strict";
import { join } from "node:path";
import { it, type TestContext } from "node:test";
import { BACKGROUND_CONTEXT, sessionOf, until, uuidv7, withAbortSignal, withTicks } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	type Browser,
	callAnswer,
	DESKTOP,
	ids,
	openPage,
	person,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";

const field = 'search input[type="search"]';
const active = 'CSS.highlights.get("sergical-find")?.values().next().value';

async function press(browser: Browser, key: string, code: string, windowsVirtualKeyCode: number, modifiers: number) {
	for (const type of ["rawKeyDown", "keyUp"])
		await browser.call("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode, modifiers });
}

async function find(browser: Browser, text: string) {
	const mac = await browser.evaluate<boolean>("/^Mac/.test(navigator.platform)");
	await press(browser, "f", "KeyF", 70, mac ? 4 : 2);
	await browser.wait(`document.activeElement?.matches('${field}')`);
	await browser.call("Input.insertText", { text });
}

async function visibleMatch(browser: Browser, position: string, text: string) {
	await browser.wait(`(() => {
		const range = ${active};
		if (range?.toString() !== ${JSON.stringify(text)}) return false;
		const rect = range.getBoundingClientRect();
		const pane = range.startContainer.parentElement.closest("[data-transcript-scroller]").getBoundingClientRect();
		return rect.height > 0 && rect.left >= pane.left && rect.right <= pane.right
			&& rect.top >= pane.top && rect.bottom <= pane.bottom
			&& document.querySelector("search output")?.textContent === ${JSON.stringify(position)};
	})()`);
}

async function setup(t: TestContext, script: string[]) {
	const context = withAbortSignal(AbortSignal.timeout(55_000), BACKGROUND_CONTEXT);
	const page = await openPage(
		{
			plugins: [join(import.meta.dirname, ".."), TEST_MODEL_PROVIDER],
			as: async (server, ctx) => {
				const pi = await server.host.root(async (c) => (await c.get(Things, {})).pi({}, c), ctx);
				return person(server, { name: "Alex", in: [pi], role: "admin" }, ctx);
			},
			viewport: DESKTOP,
		},
		context,
	);
	t.after(() => page.close(BACKGROUND_CONTEXT));
	const { browser, server } = page;
	const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const provider = await testModelProvider(
		server,
		{
			workspace: pi,
			by: page.as,
			script,
		},
		context,
	);
	const createSession = (name: string) =>
		server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const by = { kind: "person", person: page.as.person } as const;
			const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
			const made = await makeWorkspace(things, SessionWorkspace, { workspace: pi, name, by, input: { model } }, ctx);
			return sessionOf(made.workspace);
		}, context);

	return { page, context, session: await createSession("Release notes"), createSession, browser, server };
}

it(
	"finds older messages and steps through each occurrence without losing the draft",
	{ timeout: 60_000 },
	async (t) => {
		const { page, context, session, browser, server } = await setup(t, [
			[
				"Keep **Atlas** v2.1 in the release notes. The dashboard still says `ATLAS V2.1`.",
				"The rollout starts on Tuesday. We’ll move the remaining teams over on Thursday.",
				"~~~text\nrelease check --platform desktop --channel stable --tag v2.1 --region europe --stage verify --team 'CAFÉ 🚀'\n~~~",
			].join("\n\n"),
		]);
		await (await server.client(page.as, context)).root(async (ctx) => {
			const feed = withTicks(
				await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN }),
				"read",
				"send",
			)!;
			const send = (text: string, to: "people" | "agent") =>
				feed.submit({ parts: [text], whenBusy: "steer", requestId: uuidv7(), to }, ctx);
			await send("Do we call it Atlas V2.1 or Atlas v2-1?", "agent");
			await until(
				feed.view,
				(v) => (v as ConversationView | null)?.entries.some((entry) => entry.kind === "pi.assistant") ?? false,
				within("the answer", ctx),
			);
			// Put the answer beyond two history pages and the last match under Show more.
			for (let i = 0; i < 205; i++) await send(`Release checklist, item ${i + 1}: verified.`, "people");
			await send(`Final changelog:\n${"Documentation updated.\n".repeat(40)}Ready to ship Atlas v2.1.`, "people");
		}, context);
		await page.open("/?app=pi.coding.app");
		await browser.click(`[data-coding-item="${session}"] a`);
		await browser.wait(`document.querySelector("[data-transcript]")?.innerText.includes("changelog")`);
		assert.equal(
			await browser.evaluate(`document.querySelector("[data-transcript]").textContent.includes("Tuesday")`),
			false,
		);
		await browser.type("[data-message]", "Who’s on call for the rollout?");
		await find(browser, "atlas v2.1");
		await visibleMatch(browser, "1 of 4", "Atlas V2.1");
		await browser.enter();
		await visibleMatch(browser, "2 of 4", "Atlas v2.1");
		await browser.enter();
		await visibleMatch(browser, "3 of 4", "ATLAS V2.1");
		await press(browser, "Enter", "Enter", 13, 8);
		await visibleMatch(browser, "2 of 4", "Atlas v2.1");
		await browser.click('button[aria-label^="Previous match"]');
		await visibleMatch(browser, "1 of 4", "Atlas V2.1");
		await press(browser, "Enter", "Enter", 13, 8);
		await visibleMatch(browser, "4 of 4", "Atlas v2.1");
		await browser.click('button[aria-label^="Next match"]');
		await visibleMatch(browser, "1 of 4", "Atlas V2.1");
		await find(browser, "café 🚀");
		await visibleMatch(browser, "1 of 1", "CAFÉ 🚀");
		await find(browser, "[not found]");
		await browser.wait(`document.querySelector("search output")?.textContent === "No results"`);
		assert.equal(await browser.evaluate("document.activeElement.value"), "[not found]");
		await browser.escape();
		await browser.wait(`document.activeElement?.closest("[data-message]")`);
		assert.equal(await browser.text("[data-message]"), "Who’s on call for the rollout?");
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(server.errors, []);
	},
);

it("keeps the reader's place when new messages arrive during Find", { timeout: 60_000 }, async (t) => {
	const { page, context, session, browser, server } = await setup(t, []);
	await (await server.client(page.as, context)).root(async (ctx) => {
		const feed = withTicks(await ctx.get(AgentConversation, { session, conversation: ROOT_MAIN }), "send")!;
		const send = (text: string) =>
			feed.submit({ parts: [text], whenBusy: "steer", requestId: uuidv7(), to: "people" }, ctx);
		await send("Review the checklist.");
		for (let i = 1; i <= 50; i++) await send(`Item ${i} passed.`);
		await page.open("/?app=pi.coding.app");
		await browser.click(`[data-coding-item="${session}"] a`);
		await browser.wait(`document.querySelector('[data-transcript]')?.innerText.includes('Item 50')`);
		await browser.click("[data-message]");
		await find(browser, "checklist");
		await visibleMatch(browser, "1 of 1", "checklist");

		const list = `document.querySelector('[data-transcript-scroller]')`;
		await browser.evaluate(`${list}.scrollTop = (${list}.scrollHeight - ${list}.clientHeight) / 2`);
		await browser.wait(`${active}.getBoundingClientRect().bottom < ${list}.getBoundingClientRect().top`);
		const reading = await browser.evaluate(`${list}.scrollTop`);
		// Keep reading across a conversation window rollover as well as the new hit.
		for (let i = 51; i <= 110; i++) await send(`Item ${i} passed.`);
		await send("Updated the checklist.");
		await browser.wait(`document.querySelector("search output")?.textContent === "1 of 2"`);
		await browser.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
		assert.equal(await browser.evaluate(`${list}.scrollTop`), reading);
		await browser.enter();
		await visibleMatch(browser, "2 of 2", "checklist");
	}, context);
	assert.deepEqual(browser.errors, []);
	assert.deepEqual(server.errors, []);
});

it("searches only the focused chat and leaves Files and Terminals alone", { timeout: 60_000 }, async (t) => {
	const { page, session, browser, server, createSession } = await setup(t, [
		"The rollout schedule looks good.",
		callAnswer("codemode", {
			code: 'return await tools.pi__subagents__tools__spawn({name:"Reviewer",task:"Check the launch date.",tools:[],wait:true})',
		}),
		"I checked the launch date with Reviewer.",
	]);
	await page.open("/?app=pi.coding.app");
	await browser.click(`[data-coding-item="${session}"] a`);
	await browser.type("[data-message]", "Check the rollout schedule.");
	await browser.enter();
	await browser.wait(`document.querySelector('[data-transcript-answer]')?.textContent.includes('looks good')`);
	await browser.type("[data-message]", "Ask Reviewer about the launch.");
	await browser.enter();
	await browser.wait(`document.querySelector('[data-transcript]')?.innerText.includes('I checked')`);
	await browser.click('[data-subagent-card-open="Reviewer"]');
	await browser.wait(
		`document.querySelector('[data-subagents-pane] [data-transcript-answer]')?.textContent.includes('looks good')`,
	);
	await browser.click("[data-subagents-pane] [data-transcript-answer]");
	await browser.evaluate(`void (window.originFocus = document.activeElement)`);
	await find(browser, "rollout");
	await visibleMatch(browser, "1 of 1", "rollout");
	assert.ok(
		await browser.evaluate(`${active}.startContainer.parentElement.closest('[data-subagents-pane]') !== null`),
	);

	await browser.click('button[aria-label^="Close find"]');
	await browser.wait(`document.activeElement === window.originFocus`);
	const mod = (await browser.evaluate<boolean>("/^Mac/.test(navigator.platform)")) ? 4 : 2;
	await browser.click("[data-message]");
	await press(browser, "k", "KeyK", 75, mod);
	await browser.type("[data-command-menu] input", "Find in conversation");
	await browser.click('[data-command-row="Find in conversation"]');
	await browser.wait(`document.activeElement?.matches('${field}')`);
	assert.equal(await browser.evaluate("document.activeElement.value"), "");
	await browser.call("Input.insertText", { text: "rollout" });
	await visibleMatch(browser, "1 of 2", "rollout");

	// A separate session also has a main conversation. Neither hits nor the open query follow it.
	const other = await createSession("Design review");
	await browser.click(`[data-coding-item="${other}"] a`);
	await browser.wait(`location.pathname.includes("${other}") && document.activeElement?.closest("[data-message]")`);
	assert.equal(await browser.evaluate(`!!document.querySelector('${field}')`), false);
	await find(browser, "rollout");
	await browser.wait(`document.querySelector("search output")?.textContent === "No results"`);

	for (const [pane, target] of [
		["pi.files.pane", "[data-files-rows]"],
		["pi.terminals.pane", "[data-terminals-empty], [data-terminals-nowhere]"],
	] as const) {
		await browser.click("[data-coding-add]");
		await browser.click(`[data-coding-add-item="${pane}"]`);
		await browser.click(target);
		await browser.evaluate(
			`window.addEventListener('keydown', event => { window.pressed = event }, { capture: true, once: true })`,
		);
		await press(browser, "f", "KeyF", 70, mod);
		assert.equal(await browser.evaluate(`window.pressed.defaultPrevented`), false);
		assert.equal(await browser.evaluate(`!!document.querySelector('${field}')`), false);
	}
	assert.deepEqual(browser.errors, []);
	assert.deepEqual(server.errors, []);
});
