// The start screen's project menu, in the whole app: the sidebar's sections and another plugin's way to start in it, its
// rows still Pi's: picked with the keyboard, found by typing. `SECTIONS_SHOTS=<folder>` keeps screenshots.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { openPage, owner } from "@earendil-works/pi-roam/v1/testing";

// Copies without node_modules, as in page.test.ts.
const ROOT = realpathSync(mkdtempSync(join(tmpdir(), "sidebar-sections-menu-")));
after(() => rmSync(ROOT, { recursive: true, force: true }));
const SOURCE = fileURLToPath(new URL("../", import.meta.url));
for (const name of readdirSync(SOURCE))
	if (/\.(ts|tsx|css|json)$/.test(name)) cpSync(join(SOURCE, name), join(ROOT, "sections", name));
cpSync(join(SOURCE, "test", "starts"), join(ROOT, "starts"), { recursive: true });

it("lays the project menu out as the sidebar is", async (t) => {
	const viewport = { width: 1280, height: 860, phone: false };
	const page = await openPage(
		{ plugins: [join(ROOT, "sections"), join(ROOT, "starts")], as: owner, viewport },
		context,
	);
	t.after(() => page.close(context));
	const { browser } = page;
	const by = { kind: "person", person: page.as.person } as const;
	const { pi, projects } = await page.server.host.root(async (ctx) => {
		const things = await ctx.get(Things, {});
		const pi = await things.pi({}, ctx);
		const projects: Record<string, string> = {};
		for (const name of ["alpha", "beta", "gamma"]) {
			const make = { workspace: pi, name, input: { folder: tmpdir() as never }, by };
			projects[name] = (await makeWorkspace(things, Project, make, ctx)).workspace;
		}
		return { pi, projects };
	}, context);
	const shot = async (name: string) => {
		const folder = process.env.SECTIONS_SHOTS;
		if (folder !== undefined) await browser.screenshot(join(folder, `${name}.png`));
	};
	const groups = () =>
		browser.evaluate<string[]>(`[...document.querySelectorAll("[data-command-group]")].map((group) =>
			group.firstElementChild.textContent + ": " +
			[...group.querySelectorAll("[data-command-row]")].map((row) => row.getAttribute("data-command-row")).join(", "))`);
	const opens = async () => {
		await browser.click("[data-coding-where]");
		await browser.wait('document.querySelector("[data-command-row]") !== null');
	};
	const says = (wanted: readonly string[]) =>
		browser.wait(`JSON.stringify([...document.querySelectorAll("[data-command-group]")].map((group) =>
			group.firstElementChild.textContent + ": " +
			[...group.querySelectorAll("[data-command-row]")].map((row) => row.getAttribute("data-command-row")).join(", "))) ===
			${JSON.stringify(JSON.stringify(wanted))}`);

	await page.open(`/w/${pi}?app=pi.coding.app`);
	await browser.wait('document.querySelector("[data-coding-where]") !== null');
	await opens();
	await says([
		"Where the session is made: No project",
		"In a sandbox: New session on Mars",
		"Projects: alpha, beta, gamma, New project…",
	]);
	await browser.escape();
	await browser.wait('document.querySelector("[data-command-row]") === null');

	// A section, made as a person makes one.
	await browser.click("[data-coding-new-more]");
	await browser.settled("[data-coding-new-menu]");
	await browser.click("[data-sidebar-new-section]");
	await browser.wait('document.activeElement?.matches("[data-sidebar-section-name]") === true');
	await browser.call("Input.insertText", { text: "Plugins" });
	await browser.enter();
	await browser.wait(`document.querySelector('[data-sidebar-section][aria-label="Plugins"]') !== null`);
	const box = await browser.box('[data-sidebar-section][aria-label="Plugins"]');
	await browser.drag(`[data-coding-row="${projects.beta}"]`, box.x + 60, box.y + 12);
	await browser.wait(
		`document.querySelector('[data-sidebar-section] [data-coding-item="${projects.beta}"]') !== null`,
	);

	await opens();
	await says([
		"Where the session is made: No project",
		"In a sandbox: New session on Mars",
		"Plugins: beta",
		"Other projects: alpha, gamma, New project…",
	]);
	await shot("menu");

	// Down to beta and Enter: the arrows follow what is shown.
	const down = async () => {
		for (const type of ["rawKeyDown", "keyUp"])
			await browser.call("Input.dispatchKeyEvent", {
				type,
				key: "ArrowDown",
				code: "ArrowDown",
				windowsVirtualKeyCode: 40,
			});
	};
	await browser.wait('document.activeElement?.tagName === "INPUT"');
	const highlighted = () =>
		browser.evaluate<string>(
			'document.querySelector("[data-command-row][data-highlighted]")?.getAttribute("data-command-row") ?? ""',
		);
	// Where they start depends on where the pointer was left: walked until beta, each row after the one shown above it.
	const walked = [await highlighted()];
	for (let i = 0; i < 6 && walked.at(-1) !== "beta"; i++) {
		await down();
		await new Promise((resolve) => setTimeout(resolve, 150));
		const now = await highlighted();
		if (now !== walked.at(-1)) walked.push(now);
	}
	assert.deepEqual(walked.slice(-2), ["New session on Mars", "beta"]);
	await browser.enter();
	await browser.wait(`document.querySelector('[data-coding-where="${projects.beta}"]') !== null`);

	// With a project chosen the way to start is for that project.
	await opens();
	await says([
		"Where the session is made: No project",
		"beta in a sandbox: New session on Mars",
		"Plugins: beta",
		"Other projects: alpha, gamma, New project…",
	]);

	// Typed words find both, in one list.
	await browser.wait('document.activeElement?.tagName === "INPUT"');
	await browser.call("Input.insertText", { text: "mars" });
	await browser.wait('document.querySelectorAll("[data-command-row]").length === 1');
	assert.deepEqual(await groups(), ["Where the session is made: New session on Mars"]);
	await browser.enter();
	await browser.wait('document.documentElement.dataset.startedAt === "beta"');
	assert.deepEqual(browser.errors, []);
});
