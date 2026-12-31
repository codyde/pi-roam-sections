// What the sidebar's parts share while the page lives: the row being moved, the section being named, the drag, and which
// rows the rail lists at its top. A module's own store, because a row menu's item runs outside any component.

import { useSyncExternalStore } from "react";

export type Moving = { readonly item: string; readonly name: string };

type State = {
	readonly moving: Moving | undefined;
	readonly naming: string | undefined;
	/** The dragged row and what it is over: a section's id, `null` the main list, `undefined` neither. */
	readonly drag: { readonly item: string; readonly over: string | null | undefined } | undefined;
};

let state: State = { moving: undefined, naming: undefined, drag: undefined };
const listeners = new Set<() => void>();

export function setRailState(change: Partial<State>): void {
	state = { ...state, ...change };
	for (const listener of listeners) listener();
}

export function useRailState(): State {
	return useSyncExternalStore(subscribe, railState);
}

export function railState(): State {
	return state;
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

let top: ReadonlySet<string> = new Set();

export function setTopRows(rows: ReadonlySet<string>): void {
	top = rows;
}

/** Whether the rail lists workspace `item` at its top level: only those go into sections. */
export function isTopRow(item: string): boolean {
	return top.has(item);
}
