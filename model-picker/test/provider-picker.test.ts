import assert from "node:assert/strict";
import { join } from "node:path";
import { it, type TestContext } from "node:test";
import { BACKGROUND_CONTEXT, ThingsList, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionDefaultsKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	DESKTOP,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";

const trigger = "[data-providers-model-trigger]";
const search = "[data-providers-search]";
const composerFocused = "document.activeElement.closest('[data-message]') !== null";

async function pickerPage(t: TestContext) {
	const context = withAbortSignal(AbortSignal.timeout(55_000), BACKGROUND_CONTEXT);
	const page = await openPage(
		{ plugins: [TEST_MODEL_PROVIDER, join(import.meta.dirname, "..")], as: owner, viewport: DESKTOP },
		context,
	);
	t.after(() => page.close(BACKGROUND_CONTEXT));
	const { server, browser } = page;
	const workspace = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const account = (name: string) => testModelProvider(server, { workspace, by: page.as, name }, context);
	const newSession = async () => {
		const by = { kind: "person", person: page.as.person } as const;
		const session = await server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			return makeWorkspace(things, SessionWorkspace, { workspace, name: "Chat", by, input: {} }, ctx);
		}, context);
		return `/w/${workspace}/${session.workspace}?app=pi.coding.app`;
	};
	const openPicker = async () => {
		await browser.click(trigger);
		await browser.wait(`document.querySelector('${search}:focus')`);
	};
	return { page, browser, server, workspace, context, account, newSession, openPicker };
}

it("keeps the saved Session defaults model when Enter is pressed with no search", async (t) => {
	const { page, browser, server, workspace, context, account, openPicker } = await pickerPage(t);
	await account("Personal");
	const defaults = await server.host.root(async (ctx) => {
		const things = await ctx.get(ThingsList, { workspace, kind: SessionDefaultsKind.name, from: "" });
		const listed = await things.list.watch(ctx);
		const row = listed.value.rows[0];
		await listed.stop();
		assert.ok(row);
		return row.thing;
	}, context);
	const settings = `/w/${workspace}/t/${defaults}/settings`;
	await page.open(settings);
	await openPicker();
	await browser.click('[data-providers-model="faux-thinking"]');
	await browser.wait(
		`!document.querySelector('${search}') && document.querySelector('${trigger}').title.includes('faux-thinking')`,
	);
	await openPicker();
	await browser.enter();
	await browser.escape();
	await browser.wait(`!document.querySelector('${search}')`);
	await page.open(settings);
	await browser.wait(`document.querySelector('${trigger}')`);
	assert.equal(await browser.evaluate(`document.querySelector('${trigger}').title`), "faux-thinking (Personal)");
	assert.deepEqual(browser.errors, []);
});

it("keeps keyboard navigation through pinning and unpinning, then returns to the message", async (t) => {
	const { page, browser, account, newSession, openPicker } = await pickerPage(t);
	await account("Work");
	const session = await newSession();
	await page.open(session);
	const press = async (key: string, code: string, windowsVirtualKeyCode: number) => {
		for (const type of ["keyDown", "keyUp"])
			await browser.call("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode });
	};
	const star = async () => {
		await press("Tab", "Tab", 9);
		await press(" ", "Space", 32);
	};
	const down = () => press("ArrowDown", "ArrowDown", 40);
	await openPicker();
	await browser.wait(
		"document.querySelector('[data-providers-group] [aria-pressed=false]:not([aria-disabled=true])')",
	);
	await down();
	await down();
	await star();
	await browser.wait("document.querySelector('[data-providers-group] [aria-pressed=true]')");
	assert.ok(await browser.evaluate("document.activeElement.matches('[aria-pressed=true]')"));
	await browser.escape();
	await browser.wait(`!document.querySelector('${search}')`);
	assert.ok(await browser.evaluate(composerFocused));

	await openPicker();
	await browser.wait(
		"document.querySelector('[data-providers-models] [aria-pressed=true]:not([aria-disabled=true])')",
	);
	await down();
	await star();
	await browser.wait("!document.querySelector('[data-providers-models] [aria-pressed=true]')");
	await browser.enter();
	await browser.wait("document.querySelector('[data-providers-group] [aria-expanded=false]')");
	await browser.enter();
	await browser.wait("document.querySelector('[data-providers-group] [aria-expanded=true]')");
	await browser.click(trigger);
	await browser.wait(`!document.querySelector('${search}')`);
	assert.ok(await browser.evaluate(composerFocused));

	// A narrow desktop opens the sheet, but typing should still search without a second click.
	await browser.size({ ...DESKTOP, width: 720 });
	await page.open(session);
	await openPicker();
	await browser.call("Input.insertText", { text: "thinking" });
	assert.equal(await browser.evaluate(`document.querySelector('${search}').value`), "thinking");
	await browser.escape();
	await browser.wait(`!document.querySelector('${search}')`);
	assert.ok(await browser.evaluate(composerFocused));
	assert.deepEqual(browser.errors, []);
});

it("pins one account's model across visits and searches collapsed accounts", async (t) => {
	const { page, browser, account, newSession, openPicker } = await pickerPage(t);
	const work = await account("Work");
	const group = (id: string) => `[data-providers-group="${id}"]`;
	const model = '[data-providers-model="faux-thinking"]';
	await page.open("/?app=pi.coding.app");
	await openPicker();
	await browser.click(`${group(work)} [aria-pressed=false][aria-label*="faux-thinking"]:not([aria-disabled=true])`);
	await browser.wait(`document.querySelectorAll('${model}').length===2`);

	const personal = await account("Personal");
	const session = await newSession();
	await page.open(session);
	await openPicker();
	await browser.wait(`document.querySelector('${model}[aria-label*="Work"]')`);
	assert.ok(await browser.evaluate(`document.querySelector('${group(personal)} [aria-expanded=false]')!==null`));
	await browser.call("Input.insertText", { text: "personal thinking" });
	await browser.wait(
		`document.querySelector('${group(personal)} ${model}')&&!document.querySelector('${group(work)}')`,
	);
	assert.ok(
		await browser.evaluate(
			`document.querySelector('${group(personal)} [aria-pressed=false][aria-label*="faux-thinking"]')!==null`,
		),
	);
	await browser.enter();
	await browser.wait(`document.querySelector('${trigger}')?.title.includes('faux-thinking (Personal)')`);
	await browser.wait(`!document.querySelector('${search}')`);
	assert.ok(await browser.evaluate(composerFocused));
	await browser.click("[data-providers-thinking]");
	await browser.wait("document.activeElement.matches('[role=option]')");
	await browser.escape();
	await browser.wait("document.querySelector('[data-providers-thinking][aria-expanded=false]')");
	assert.ok(await browser.evaluate(composerFocused));

	await browser.size(PHONE);
	await page.open(session);
	await browser.click(trigger);
	await browser.wait(`document.querySelector('${model}[aria-label*="Work"]')`);
	assert.ok(await browser.evaluate(`!document.querySelector('${search}:focus')`));
	await browser.click(`${group(personal)} [aria-expanded=false]`);
	assert.ok(await browser.evaluate(`document.querySelector('${group(personal)} ${model}[aria-current=true]')!==null`));
	await browser.click('[aria-pressed=true][aria-label*="Work"]');
	await browser.wait(`!document.querySelector('${model}[aria-label*="Work"]')`);
	await browser.click(`${group(personal)} ${model}`);
	await browser.wait(`!document.querySelector('${search}')`);
	assert.deepEqual(browser.errors, []);
});
