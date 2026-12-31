// "New section" in the ⋯ beside the sidebar's New. That menu lists only kinds a place can make and takes no plugin's item,
// and a section is no thing of a place. So the item is a copy of the menu's own last row, put above it once the menu is
// in the page: the same look in the desktop's menu and the phone's sheet. If a Pi update renames the menu's markers, the
// item is gone from here, and a row's "Move to section…" still makes sections.

import { useEffect, useEffectEvent } from "react";

const TRIGGER = "[data-coding-new-more]";
const MENU = "[data-coding-new-menu]";
const ENTRY = "[data-coding-new-entry]";
const MINE = "data-sidebar-new-section";

/** Adds an item named `label` to the ⋯'s menu, each time it opens; `onChoose` runs once the menu is gone. */
export function useNewMenuItem(label: string, offered: boolean, onChoose: () => void): void {
	const chosen = useEffectEvent(onChoose);
	useEffect(() => {
		if (!offered) return;
		// Watches the page only from a press of ⋯ until its menu is there.
		const opening = new MutationObserver(() => {
			const menu = document.querySelector(MENU);
			const last = menu === null ? undefined : [...menu.querySelectorAll<HTMLElement>(ENTRY)].at(-1);
			if (menu === null || last === undefined) return;
			opening.disconnect();
			if (menu.querySelector(`[${MINE}]`) === null) insert(menu, last, label, () => chosen());
		});
		const press = (event: Event) => {
			if (event.target instanceof Element && event.target.closest(TRIGGER) !== null)
				opening.observe(document.body, { childList: true, subtree: true });
		};
		const events = ["pointerdown", "click", "keydown"] as const;
		for (const type of events) document.addEventListener(type, press, true);
		return () => {
			opening.disconnect();
			for (const type of events) document.removeEventListener(type, press, true);
		};
	}, [label, offered]);
}

function insert(menu: Element, last: HTMLElement, label: string, onChoose: () => void): void {
	// A phone's row may stand in an item of its list: the copy takes the whole of it.
	const outer = last.parentElement?.childElementCount === 1 ? last.parentElement : last;
	const copy = outer.cloneNode(true) as HTMLElement;
	const item = copy.matches(ENTRY) ? copy : copy.querySelector<HTMLElement>(ENTRY);
	if (item === null) return;
	for (const each of [copy, ...copy.querySelectorAll("[id]")]) each.removeAttribute("id");
	item.removeAttribute("data-coding-new-entry");
	item.removeAttribute("data-highlighted");
	item.setAttribute(MINE, "");
	item.tabIndex = -1;
	const words = document.createTreeWalker(item, NodeFilter.SHOW_TEXT).nextNode();
	if (words === null) return;
	words.textContent = label;
	outer.before(copy);

	const choose = () => {
		menu.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }),
		);
		// The closing menu gives the focus back first; the new section's name takes it after.
		const gone = () =>
			menu.isConnected && menu.getClientRects().length > 0 ? requestAnimationFrame(gone) : onChoose();
		requestAnimationFrame(gone);
	};
	item.addEventListener("click", (event) => {
		event.stopPropagation();
		choose();
	});
	// The menu moves its highlight over the items it knows; this one takes its place between its neighbours.
	// The menu still holds its last item as the highlighted one meanwhile: its mark is put back as this one's goes.
	let others: readonly Element[] = [];
	item.addEventListener("focus", () => {
		others = [...menu.querySelectorAll("[data-highlighted]")];
		for (const other of others) other.removeAttribute("data-highlighted");
		item.setAttribute("data-highlighted", "");
	});
	item.addEventListener("blur", () => {
		item.removeAttribute("data-highlighted");
		for (const other of others) other.setAttribute("data-highlighted", "");
	});
	if (item.getAttribute("role") !== "menuitem") return;
	item.addEventListener("pointermove", () => item.focus({ preventScroll: true }));
	menu.addEventListener(
		"keydown",
		(event) => {
			if (!(event instanceof KeyboardEvent)) return;
			const at = document.activeElement;
			const [before, after] = [item.previousElementSibling, item.nextElementSibling];
			const take = (to?: Element | null) => {
				event.preventDefault();
				event.stopPropagation();
				if (to instanceof HTMLElement) to.focus();
			};
			if (at === item) {
				if (event.key === "ArrowUp") take(before);
				else if (event.key === "ArrowDown") take(after);
				else if (event.key === "Enter" || event.key === " ") {
					take();
					choose();
				}
			} else if ((event.key === "ArrowDown" && at === before) || (event.key === "ArrowUp" && at === after))
				take(item);
		},
		true,
	);
}
