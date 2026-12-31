// The sections in the whole app, since they stand in the sidebar's own model and markup: made, named, filled from a row's
// menu and by a drag, kept over a reload, folded, deleted. `SECTIONS_SHOTS=<folder>` keeps screenshots.
import { cpSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { openPage, owner } from "@earendil-works/pi-roam/v1/testing";

// A copy without node_modules: Pi Roam 1.12's builder refuses its own published contracts where it is installed inside
// the plugin's folder, as for this test. A running Pi takes them.
const ROOT = realpathSync(mkdtempSync(join(tmpdir(), "sidebar-sections-")));
after(() => rmSync(ROOT, { recursive: true, force: true }));
const SOURCE = fileURLToPath(new URL("../", import.meta.url));
for (const name of readdirSync(SOURCE))
	if (/\.(ts|tsx|css|json)$/.test(name)) cpSync(join(SOURCE, name), join(ROOT, name));

it("sorts the sidebar's folders into sections without moving them", async (t) => {
	const viewport = { width: 1280, height: 860, phone: false };
	const page = await openPage({ plugins: [ROOT], as: owner, viewport }, context);
	t.after(() => page.close(context));
	const { browser } = page;
	const by = { kind: "person", person: page.as.person } as const;
	const { pi, skydeck, railway, webshop, chat } = await page.server.host.root(async (ctx) => {
		const things = await ctx.get(Things, {});
		const pi = await things.pi({}, ctx);
		const project = async (name: string) =>
			(await makeWorkspace(things, Project, { workspace: pi, name, input: { folder: tmpdir() as never }, by }, ctx))
				.workspace;
		const [skydeck, railway, webshop] = [
			await project("Skydeck"),
			await project("Railway"),
			await project("webshop"),
		];
		const { workspace: chat } = await makeWorkspace(
			things,
			SessionWorkspace,
			{ workspace: skydeck, name: "Fix the HUD", input: {}, by },
			ctx,
		);
		return { pi, skydeck, railway, webshop, chat };
	}, context);
	const shot = async (name: string) => {
		const folder = process.env.SECTIONS_SHOTS;
		if (folder !== undefined) await browser.screenshot(join(folder, `${name}.png`));
	};
	// Where each row shows: "main", or its section's name.
	const shows = (where: Readonly<Record<string, string>>) =>
		browser.wait(`(() => {
			const at = (id) => [...document.querySelectorAll('[data-coding-item="' + id + '"]')]
				.filter((row) => row.getClientRects().length > 0)
				.map((row) => row.closest("[data-sidebar-section]")?.getAttribute("aria-label") ?? "main").join("+");
			return Object.entries(${JSON.stringify(where)}).every(([id, name]) => at(id) === name);
		})()`);
	const type = async (name: string) => {
		await browser.wait('document.activeElement?.matches("[data-sidebar-section-name]") === true');
		await browser.call("Input.insertText", { text: name });
		await browser.enter();
		await browser.wait(`document.querySelector('[data-sidebar-section][aria-label="${name}"]') !== null`);
	};
	const open = `[data-coding-item="${skydeck}"] [data-coding-row]`;
	const menu = async (id: string) => {
		const { x, y, width, height } = await browser.box(`[data-coding-item="${id}"] [data-coding-row]`);
		const at = { x: x + width / 2, y: y + height / 2, button: "right", clickCount: 1 };
		for (const type of ["mousePressed", "mouseReleased"])
			await browser.call("Input.dispatchMouseEvent", { type, ...at });
		await browser.wait(
			'[...document.querySelectorAll("[role=menuitem]")].some((e) => e.textContent === "Move to section…")',
		);
		await browser.evaluate(
			'[...document.querySelectorAll("[role=menuitem]")].find((e) => e.textContent === "Move to section…").click()',
		);
		await browser.wait('document.querySelector("[data-sidebar-move]") !== null');
	};
	await page.open(`/w/${pi}`);
	await browser.wait(`document.querySelector('${open}') !== null`);
	await shows({ [skydeck]: "main", [railway]: "main", [webshop]: "main" });

	await browser.click("[data-coding-new-more]");
	await browser.settled("[data-coding-new-menu]");
	const item = await browser.box("[data-sidebar-new-section]");
	await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: item.x + 40, y: item.y + item.height / 2 });
	await browser.wait('document.querySelector("[data-sidebar-new-section][data-highlighted]") !== null');
	await shot("new-menu");
	await browser.click("[data-sidebar-new-section]");
	await type("Plugins");
	await menu(skydeck);
	await shot("sheet");
	await browser.click('[data-sidebar-move-to]:not([data-sidebar-move-to="new"])');
	await shows({ [skydeck]: "Plugins", [railway]: "main", [webshop]: "main" });

	// A new section from the row's own menu.
	await menu(webshop);
	await browser.click('[data-sidebar-move-to="new"]');
	await type("Remote Agents");
	await shows({ [webshop]: "Remote Agents" });

	// Dropped on the section's label: a button, which alone takes no drop.
	const box = await browser.box('[data-sidebar-section][aria-label="Plugins"]');
	await browser.drag(`[data-coding-row="${railway}"]`, box.x + 60, box.y + 12, () => shot("drag"));
	await shows({ [skydeck]: "Plugins", [railway]: "Plugins", [webshop]: "Remote Agents" });

	// A folder opens in its section as in the main list.
	await browser.click(`[data-sidebar-section] [data-coding-fold="${skydeck}"]`);
	await shows({ [chat]: "Plugins" });
	await shot("sections");

	await page.open(`/w/${pi}`);
	await shows({ [skydeck]: "Plugins", [railway]: "Plugins", [webshop]: "Remote Agents", [chat]: "Plugins" });

	// Back to the main list, which has no row left: room opens there while the row is dragged.
	const archive = await browser.box("[data-coding-archive]");
	await browser.drag(`[data-coding-row="${webshop}"]`, archive.x + 60, archive.y + 10, () => shot("back"));
	await shows({ [webshop]: "main" });

	await browser.click('[aria-label="Plugins"] [data-sidebar-section-fold]');
	await shows({ [skydeck]: "", [railway]: "" });
	await shot("folded");

	// Deleting a section gives its folders back.
	await browser.click('[aria-label="Plugins"] [data-sidebar-section-menu]');
	await browser.wait(
		'[...document.querySelectorAll("[role=menuitem]")].some((e) => e.textContent === "Delete section")',
	);
	await browser.evaluate(
		'[...document.querySelectorAll("[role=menuitem]")].find((e) => e.textContent === "Delete section").click()',
	);
	await shows({ [skydeck]: "main", [railway]: "main", [webshop]: "main" });

	// By the keyboard: up from the last item, Enter.
	const key = async (key: string, windowsVirtualKeyCode: number) => {
		for (const type of ["rawKeyDown", "keyUp"])
			await browser.call("Input.dispatchKeyEvent", { type, key, code: key, windowsVirtualKeyCode });
	};
	await browser.evaluate('document.querySelector("[data-coding-new-more]").focus()');
	await browser.enter();
	await browser.wait('document.querySelector("[data-sidebar-new-section]") !== null');
	await browser.wait('document.activeElement?.closest("[data-coding-new-menu]") != null');
	await key("End", 35);
	await browser.wait('document.activeElement?.matches("[data-coding-new-entry=any]") === true');
	await key("ArrowUp", 38);
	await browser.wait('document.activeElement?.matches("[data-sidebar-new-section]") === true');
	const highlighted =
		'[...document.querySelectorAll("[data-coding-new-menu] [data-highlighted]")].map((e) => e.textContent).join()';
	await browser.wait(`${highlighted} === "New section"`);
	await key("ArrowUp", 38);
	await browser.wait(`${highlighted} === "New project…"`);
	await key("ArrowDown", 40);
	await browser.wait(`${highlighted} === "New section"`);
	await browser.enter();
	await type("By keys");

	// The phone's sheet.
	await browser.size({ width: 390, height: 844, phone: true });
	await page.open(`/w/${pi}`);
	await browser.settled("[data-coding-start]");
	// ☰, first in the bar.
	for (const type of ["mousePressed", "mouseReleased"])
		await browser.call("Input.dispatchMouseEvent", { type, x: 28, y: 26, button: "left", clickCount: 1 });
	// The drawer slid in: ⋯ stands still.
	await browser.wait('document.querySelector("[data-coding-new-more]") !== null');
	await new Promise((resolve) => setTimeout(resolve, 700));
	await browser.click("[data-coding-new-more]");
	await browser.wait('document.querySelector("[data-sidebar-new-section]") !== null');
	await new Promise((resolve) => setTimeout(resolve, 500));
	await shot("phone-menu");
	await browser.click("[data-sidebar-new-section]");
	await type("On a phone");
	await shot("phone");
});
