// Dragging a rail row into a section, or back to the main list. The rail's row links are draggable already (a drop on a
// composer mentions the row), so this listens on the document and takes only drops over the sidebar.

import { useEffect, useEffectEvent } from "react";
import { isTopRow, railState, setRailState } from "./rail-state.ts";

/** Calls `onDrop` with the dropped row and its section (`undefined`: the main list). */
export function useRowDrag(onDrop: (item: string, section: string | undefined) => void): void {
	const dropped = useEffectEvent(onDrop);
	useEffect(() => {
		const start = (event: DragEvent) => {
			const row = event.target instanceof Element ? event.target.closest("[data-coding-row]") : null;
			const item = row?.getAttribute("data-coding-row");
			if (item && isTopRow(item)) setRailState({ drag: { item, over: undefined } });
		};
		const over = (event: DragEvent) => {
			const { drag } = railState();
			if (drag === undefined) return;
			const target = targetOf(event);
			if (target !== undefined) {
				event.preventDefault();
				// The rail's rows allow a copy only (`dragMentions`).
				if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "copy";
			}
			if (target !== drag.over) setRailState({ drag: { ...drag, over: target } });
		};
		const drop = (event: DragEvent) => {
			const { drag } = railState();
			const target = targetOf(event);
			if (drag === undefined || target === undefined) return;
			event.preventDefault();
			event.stopPropagation();
			setRailState({ drag: undefined });
			dropped(drag.item, target ?? undefined);
		};
		const end = () => {
			if (railState().drag !== undefined) setRailState({ drag: undefined });
		};
		document.addEventListener("dragstart", start);
		document.addEventListener("dragover", over, true);
		document.addEventListener("drop", drop, true);
		document.addEventListener("dragend", end);
		return () => {
			document.removeEventListener("dragstart", start);
			document.removeEventListener("dragover", over, true);
			document.removeEventListener("drop", drop, true);
			document.removeEventListener("dragend", end);
			end();
		};
	}, []);
}

/** The section under the pointer (its id), the main list (`null`), or neither (`undefined`). */
function targetOf(event: DragEvent): string | null | undefined {
	if (!(event.target instanceof Element)) return undefined;
	const section = event.target.closest("[data-sidebar-section]");
	if (section !== null) return section.getAttribute("data-sidebar-section") ?? undefined;
	return event.target.closest("[data-coding-places]") === null ? undefined : null;
}
