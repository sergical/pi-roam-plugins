// Jumping between sessions on a real Pi, in a page of a real browser with real key presses: the count from the top
// (pinned first, a folded project left out), the number row and the number pad, and the keycaps while the key is held.

import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { BACKGROUND_CONTEXT, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";

it("opens the nth session the sidebar shows", { skip: BROWSER_SKIP, timeout: 60_000 }, async (t) => {
	const context = withAbortSignal(AbortSignal.timeout(55_000), BACKGROUND_CONTEXT);
	const page = await openPage({ plugins: [join(import.meta.dirname, "..")], as: owner, viewport: DESKTOP }, context);
	t.after(() => page.close(BACKGROUND_CONTEXT));
	const { browser, server } = page;
	const { pinned, loose, project, inside } = await server.host.root(async (ctx) => {
		const things = await ctx.get(Things, {});
		const pi = await things.pi({}, ctx);
		const by = { kind: "person", person: page.as.person } as const;
		const session = async (name: string, workspace = pi) =>
			(await makeWorkspace(things, SessionWorkspace, { workspace, name, by, input: {} }, ctx)).workspace;
		const { workspace: project } = await makeWorkspace(
			things,
			Project,
			{ workspace: pi, name: "Project", by, input: { folder: server.home } },
			ctx,
		);
		return {
			project,
			inside: await session("Inside the project", project),
			pinned: await session("Pinned"),
			loose: await session("Loose"),
		};
	}, context);
	await page.open("/?app=pi.coding.app");
	await browser.click(`[data-coding-item="${pinned}"] [data-coding-more]`);
	await browser.click('[data-coding-action="pi.coding.pin"]');
	await browser.wait(`document.querySelector('[data-coding-pinned-item="${pinned}"]')`);

	const mac = await browser.evaluate<boolean>("/^Mac/.test(navigator.platform)");
	const held = mac ? 4 : 2;
	const modifier = mac
		? { key: "Meta", code: "MetaLeft", windowsVirtualKeyCode: 91 }
		: { key: "Control", code: "ControlLeft", windowsVirtualKeyCode: 17 };
	const hold = () => browser.call("Input.dispatchKeyEvent", { type: "rawKeyDown", modifiers: held, ...modifier });
	const release = () => browser.call("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 0, ...modifier });
	const press = async (key: string, code: string, windowsVirtualKeyCode: number) => {
		for (const type of ["rawKeyDown", "keyUp"])
			await browser.call("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode, modifiers: held });
	};
	const row = (n: number) => press(String(n), `Digit${n}`, 48 + n);
	const pad = (n: number) => press(String(n), `Numpad${n}`, 96 + n);
	const shows = (session: string) => browser.wait(`location.pathname.includes("${session}")`);
	const keycap = (session: string) =>
		`getComputedStyle(document.querySelector('[data-coding-item="${session}"] [data-coding-status]').parentElement, "::before").content`;

	// The keycaps stay for the next jump, through the first one's move of the focus.
	await hold();
	await browser.wait(`${keycap(loose)}.includes("2")`);
	await pad(1);
	await shows(pinned);
	await browser.wait("document.activeElement?.closest('[data-message]')");
	assert.ok((await browser.evaluate<string>(keycap(loose))).includes("2"));
	await row(2);
	await shows(loose);
	// The project is folded: its session has no number until it shows.
	await row(3);
	await release();
	await browser.click(`[data-coding-fold="${project}"]`);
	await browser.wait(`document.querySelector('a[data-coding-row="${inside}"]')?.checkVisibility()`);
	assert.ok(await browser.evaluate(`location.pathname.includes("${loose}")`));

	assert.equal(await browser.evaluate(keycap(inside)), "none");
	await hold();
	await browser.wait(`${keycap(inside)}.includes("3")`);
	await row(3);
	await shows(inside);
	await release();
	await browser.wait(`${keycap(inside)} === "none"`);
	assert.deepEqual(browser.errors, []);
});
