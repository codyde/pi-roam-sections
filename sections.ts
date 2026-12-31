// The person's sections and every change to them, as pure functions. A section lists workspaces by id; an item is in one
// section at most. An id the sidebar doesn't list now (archived, no longer shared) stays, so it returns to its section.

import { arr, obj, str } from "@earendil-works/pi-roam/v1";
import { sidebarSectionsPlugin } from "./plugin.ts";

export const NAME_MAX = 60;
export const SECTIONS_MAX = 50;
const ITEMS_MAX = 500;

export type Section = { id: string; name: string; items: string[] };

/** The person's sections in their order (`sidebar-sections.sections`), the same in every browser they sign in on. */
export const Sections = sidebarSectionsPlugin.preference<Section[]>("sections", {
	version: 1,
	schema: arr(
		obj({
			id: str({ min: 1, max: 40 }),
			name: str({ min: 1, max: NAME_MAX }),
			items: arr(str({ min: 1, max: 80 }), { max: ITEMS_MAX }),
		}),
		{ max: SECTIONS_MAX },
	),
	default: [],
});

/** `item` in section `id` alone; `undefined`: in none, so back in the main list. */
export function assign(sections: Section[], item: string, id: string | undefined): Section[] {
	return sections.map((section) => {
		if (section.id === id)
			return section.items.includes(item) ? section : { ...section, items: [...section.items, item] };
		return section.items.includes(item)
			? { ...section, items: section.items.filter((each) => each !== item) }
			: section;
	});
}

export function add(sections: Section[], id: string, name: string): Section[] {
	return [...sections, { id, name, items: [] }];
}

export function rename(sections: Section[], id: string, name: string): Section[] {
	const next = name.trim().slice(0, NAME_MAX);
	return next === ""
		? sections
		: sections.map((section) => (section.id === id ? { ...section, name: next } : section));
}

export function remove(sections: Section[], id: string): Section[] {
	return sections.filter((section) => section.id !== id);
}

/** Section `id` one place up (`-1`) or down (`1`); at the end already: unchanged. */
export function shift(sections: Section[], id: string, by: -1 | 1): Section[] {
	const from = sections.findIndex((section) => section.id === id);
	const [one, other] = [sections[from], sections[from + by]];
	if (one === undefined || other === undefined) return sections;
	return sections.map((section) => (section === one ? other : section === other ? one : section));
}

/** The section `item` is in. */
export function sectionOf(sections: Section[], item: string): Section | undefined {
	return sections.find((section) => section.items.includes(item));
}
