import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { BACKGROUND_CONTEXT, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import {
	DESKTOP,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";

it("pins one account's model across visits and searches collapsed accounts", async (t) => {
	const context = withAbortSignal(AbortSignal.timeout(55_000), BACKGROUND_CONTEXT);
	const page = await openPage(
		{ plugins: [TEST_MODEL_PROVIDER, join(import.meta.dirname, "..")], as: owner, viewport: DESKTOP },
		context,
	);
	t.after(() => page.close(BACKGROUND_CONTEXT));
	const { server, browser } = page;
	const workspace = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const account = (name: string) => testModelProvider(server, { workspace, by: page.as, name }, context);
	const work = await account("Work");
	const personal = await account("Personal");
	const group = (id: string) => `[data-providers-group="${id}"]`;
	const model = '[data-providers-model="faux-thinking"]';
	const open = async () => {
		await page.open("/?app=pi.coding.app");
		await browser.click("[data-providers-model-trigger]");
		await browser.wait(`document.querySelector('${group(work)}')`);
	};
	await open();
	await browser.click(`${group(work)} [aria-expanded=false]`);
	await browser.click(`${group(work)} [aria-pressed=false][aria-label*="faux-thinking"]:not(:disabled)`);
	await browser.wait(`document.querySelectorAll('${model}').length===2`);
	await open();
	await browser.wait(`document.querySelector('${model}[aria-label*="Work"]')`);
	await browser.click(`${group(personal)} [aria-expanded=false]`);
	assert.ok(
		await browser.evaluate(
			`document.querySelector('${group(personal)} [aria-pressed=false][aria-label*="faux-thinking"]')!==null`,
		),
	);
	await browser.click(`${group(personal)} [aria-expanded=true]`);
	await browser.type("[data-providers-search]", "personal thinking");
	await browser.wait(
		`document.querySelector('${group(personal)} ${model}')&&!document.querySelector('${group(work)}')`,
	);
	await browser.enter();
	await browser.wait(
		`document.querySelector('[data-providers-model-trigger]')?.title.includes('faux-thinking (Personal)')`,
	);
	await browser.click("[data-providers-thinking]");
	await browser.escape();
	await browser.size(PHONE);
	await open();
	await browser.wait(`document.querySelector('${model}[aria-label*="Work"]')`);
	await browser.click(`${group(personal)} [aria-expanded=false]`);
	await browser.click('[aria-pressed=true][aria-label*="Work"]');
	await browser.wait(`!document.querySelector('${model}[aria-label*="Work"]')`);
	await browser.click(`${group(personal)} ${model}`);
	await browser.wait("!document.querySelector('[data-providers-search]')");
	assert.deepEqual(browser.errors, []);
});
