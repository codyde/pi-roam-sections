// The sections in the coding app's sidebar, above its own list of places. Each one draws the rail's own Places tree over
// a model that lists only the section's rows at the top, so folds, menus, status marks and what opens below a row stay
// Pi's. The rows a section shows are hidden in the main list by a style, never taken out of it: with this plugin off, or
// where the rail draws no Places, everything is where Pi puts it. Nothing here moves a workspace.

import { IconButton, Input } from "@earendil-works/elanor-react";
import type { Context, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { bool } from "@earendil-works/pi-roam/v1";
import {
	ActionRow,
	AddIcon,
	ArrowDownwardIcon,
	ArrowUpwardIcon,
	CheckIcon,
	DeleteIcon,
	EditIcon,
	ErrorLine,
	KeyboardArrowDownIcon,
	LayersIcon,
	Menu,
	MoreHorizIcon,
	plugin,
	RowList,
	RowSheet,
	useAction,
	useMessages,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import type { CodingRailSection, RailAction, RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { type KeyboardEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRowDrag } from "./drag.ts";
import { messages } from "./messages.ts";
import { useNewMenuItem } from "./new-menu.ts";
import { sidebarSectionsPlugin } from "./plugin.ts";
import styles from "./rail.module.css";
import { isTopRow, type Moving, setRailState, setTopRows, useRailState } from "./rail-state.ts";
import {
	add,
	assign,
	NAME_MAX,
	remove,
	rename,
	SECTIONS_MAX,
	type Section,
	Sections,
	sectionOf,
	shift,
} from "./sections.ts";

type RailPartProps = { readonly root: WorkspaceId; readonly model: RailModel };

/** The rail's own Places section, whose component draws each section's tree. */
const PLACES = "pi.coding.places";

/** Whether each section is folded, per person on this device, as the rail keeps its own folds. */
const Folded = plugin("sidebar-sections").pageSlot<boolean>("folded", {
	initial: false,
	stored: { version: 1, schema: bool() },
});

/** An id without `crypto.randomUUID`, which a page served over plain http doesn't have. */
function newId(): string {
	return [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The person's sections, and a change of them; a refusal shows as `error`. */
function useSections() {
	const [sections, set] = usePreference(Sections);
	const action = useAction();
	const change = (next: Section[]) => (next === sections ? undefined : action.run((ctx: Context) => set(next, ctx)));
	/** A new section, its name being typed; `item` goes into it. */
	const create = async (name: string, item?: string) => {
		const id = newId();
		const made = add(sections, id, name);
		const result = await change(item === undefined ? made : assign(made, item, id));
		if (result?.kind === "done") setRailState({ naming: id });
	};
	return { sections, change, create, full: sections.length >= SECTIONS_MAX, error: action.error };
}

/** The person's sections (see the file's head). */
function SectionsPart({ root, model }: RailPartProps) {
	const { t } = useMessages(messages);
	const { sections, change, create, full, error } = useSections();
	const { drag, moving } = useRailState();
	const level = model.source.useLevel(root, model.rootPath);
	const children = level.kind === "ready" ? level.value.children : undefined;
	const top = useMemo(() => new Set<string>(children?.map(({ workspace }) => workspace)), [children]);
	useLayoutEffect(() => {
		setTopRows(top);
		return () => setTopRows(new Set());
	}, [top]);
	useNewMenuItem(t("newSection"), !full, () => void create(t("newSection")));
	useRowDrag((item, section) => void change(assign(sections, item, section)));
	const hidden = sections.flatMap(({ items }) => items.filter((id) => top.has(id)));
	const Places = model.sections.find(({ part }) => part === PLACES)?.component;
	const fromSection = drag !== undefined && sectionOf(sections, drag.item) !== undefined;
	useStyles(
		Places === undefined
			? ""
			: hiddenRows(hidden) +
					(drag === undefined ? "" : BUTTONS_PASS) +
					(fromSection ? MAIN_LIST_ROOM : "") +
					(fromSection && drag.over === null ? MAIN_LIST_TARGET : ""),
	);
	if (Places === undefined) return null;
	// Below Pi's top (a place that opens as its own app), only the sections holding something there.
	const shown =
		model.rootPath.length === 1 ? sections : sections.filter(({ items }) => items.some((id) => top.has(id)));
	return (
		<div className={styles.sections} data-sidebar-sections="">
			{shown.map((section) => (
				<SectionView
					change={change}
					count={section.items.filter((id) => top.has(id)).length}
					key={section.id}
					model={model}
					Places={Places}
					root={root}
					section={section}
					sections={sections}
				/>
			))}
			<ErrorLine text={error} />
			{moving === undefined ? null : (
				<MoveSheet change={change} create={create} key={moving.item} moving={moving} sections={sections} />
			)}
		</div>
	);
}

/** Page-wide rules while mounted, set before the paint. Pi's content policy refuses an inline `<style>`. */
function useStyles(rules: string): void {
	useLayoutEffect(() => {
		if (rules === "") return;
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(rules);
		document.adoptedStyleSheets.push(sheet);
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [rules]);
}

/** Hides `items` in the rail's own list, not in the sections. */
function hiddenRows(items: readonly string[]): string {
	if (items.length === 0) return "";
	const rows = items.map((id) => `[data-coding-item="${CSS.escape(id)}"]`).join(",");
	return `[data-coding-places] :is(${rows}):not([data-sidebar-sections] *) { display: none; }`;
}

/** While a row is dragged: Chrome gives a button no drop, so a section's label or a row's fold would refuse it. */
const BUTTONS_PASS = "[data-sidebar-sections] button, [data-coding-places] button { pointer-events: none; }";

/** Room to drop a section's row back into the main list, also where every row is in a section. */
const MAIN_LIST_ROOM = "[data-coding-places]:not([data-sidebar-sections] *) { min-block-size: 48px; }";

const MAIN_LIST_TARGET = `[data-coding-places]:not([data-sidebar-sections] *) {
	outline: 2px dashed var(--semantic-color-focus-halo); outline-offset: -2px; border-radius: 6px;
}`;

type Change = ReturnType<typeof useSections>["change"];

function SectionView({
	section,
	sections,
	count,
	change,
	Places,
	root,
	model,
}: RailPartProps & {
	readonly section: Section;
	readonly sections: Section[];
	readonly count: number;
	readonly change: Change;
	readonly Places: CodingRailSection["component"];
}) {
	const { t } = useMessages(messages);
	const { drag, naming } = useRailState();
	const [folded, setFolded] = usePageSlot(Folded, section.id);
	const own = useMemo(() => modelOf(model, root, section.items), [model, root, section.items]);
	const { id, name } = section;
	return (
		<section
			aria-label={name}
			className={styles.section}
			data-drop={drag?.over === id ? "" : undefined}
			data-sidebar-section={id}
		>
			{naming === id ? (
				<NameField name={name} onName={(next) => change(rename(sections, id, next))} />
			) : (
				<div className={styles.head}>
					<button
						aria-expanded={!folded}
						className={styles.fold}
						data-sidebar-section-fold=""
						onClick={() => setFolded(!folded)}
						type="button"
					>
						<span className={styles.name}>{name}</span>
						<span aria-hidden className={styles.chevron}>
							<KeyboardArrowDownIcon />
						</span>
						{folded && count > 0 ? <span className={styles.count}>{count}</span> : null}
					</button>
					<SectionMenu change={change} section={section} sections={sections} />
				</div>
			)}
			{folded ? null : count === 0 ? (
				<p className={styles.empty}>{t("empty")}</p>
			) : (
				<Places model={own} root={root} />
			)}
		</section>
	);
}

/** The rail's model with only `items` at the top level, and none of that level's things (the main list has them). */
function modelOf(model: RailModel, root: WorkspaceId, items: readonly string[]): RailModel {
	const within = (row: RailRow) => items.includes(row.workspace);
	return {
		...model,
		level: (held) => {
			const level = model.level(held);
			if (level.workspace !== root) return level;
			return { ...level, sessions: level.sessions.filter(within), places: level.places.filter(within) };
		},
		things: (workspace, path, listed, grouping) =>
			workspace === root ? NO_THINGS : model.things(workspace, path, listed, grouping),
	};
}

const NO_THINGS = { kind: "ready", content: [], here: [], above: [], aboveCount: 0, hidden: [] } as const;

/** The section's name being typed: Enter or leaving the field keeps it, Escape doesn't. */
function NameField({ name, onName }: { readonly name: string; readonly onName: (name: string) => void }) {
	const { t } = useMessages(messages);
	const [draft, setDraft] = useState(name);
	const field = useRef<HTMLInputElement>(null);
	const ended = useRef(false);
	useLayoutEffect(() => {
		field.current?.focus();
		field.current?.select();
		field.current?.scrollIntoView({ block: "nearest" });
	}, []);
	const end = (keep: boolean) => {
		if (ended.current) return;
		ended.current = true;
		if (keep && draft.trim() !== name) onName(draft);
		setRailState({ naming: undefined });
	};
	return (
		<div className={styles.naming}>
			<Input
				aria-label={t("nameLabel")}
				autoComplete="off"
				data-sidebar-section-name=""
				maxLength={NAME_MAX}
				onBlur={() => end(true)}
				onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
					if (event.nativeEvent.isComposing) return;
					if (event.key !== "Enter" && event.key !== "Escape") return;
					event.preventDefault();
					end(event.key === "Enter");
				}}
				onValueChange={setDraft}
				ref={field}
				value={draft}
			/>
		</div>
	);
}

/** A section's ⋯. Deleting asks nothing: its rows go back to the main list and nothing else is lost. */
function SectionMenu({
	section: { id, name },
	sections,
	change,
}: {
	readonly section: Section;
	readonly sections: Section[];
	readonly change: Change;
}) {
	const { t } = useMessages(messages);
	// Rename: the closing menu leaves the focus to the name's field.
	const toField = useRef(false);
	const at = sections.findIndex((section) => section.id === id);
	return (
		<Menu.Root>
			<Menu.Trigger
				render={
					<IconButton
						aria-label={t("sectionMenu", name)}
						className={styles.more}
						data-sidebar-section-menu=""
						density="compact"
						hierarchy="tertiary"
					/>
				}
			>
				<MoreHorizIcon />
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner align="end" sideOffset={4}>
					<Menu.Popup
						finalFocus={() => {
							const back = !toField.current;
							toField.current = false;
							return back;
						}}
					>
						<Menu.Item
							closeOnClick
							icon={<EditIcon />}
							onClick={() => {
								toField.current = true;
								setRailState({ naming: id });
							}}
						>
							{t("rename")}
						</Menu.Item>
						{at === 0 ? null : (
							<Menu.Item
								closeOnClick
								icon={<ArrowUpwardIcon />}
								onClick={() => void change(shift(sections, id, -1))}
							>
								{t("up")}
							</Menu.Item>
						)}
						{at === sections.length - 1 ? null : (
							<Menu.Item
								closeOnClick
								icon={<ArrowDownwardIcon />}
								onClick={() => void change(shift(sections, id, 1))}
							>
								{t("down")}
							</Menu.Item>
						)}
						<Menu.Item closeOnClick icon={<DeleteIcon />} onClick={() => void change(remove(sections, id))}>
							{t("remove")}
						</Menu.Item>
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

/** Which section a row goes to; the pick is made once the sheet is gone, so a new section's name takes the focus. */
function MoveSheet({
	moving: { item, name },
	sections,
	change,
	create,
}: {
	readonly moving: Moving;
	readonly sections: Section[];
	readonly change: Change;
	readonly create: ReturnType<typeof useSections>["create"];
}) {
	const { t } = useMessages(messages);
	const now = sectionOf(sections, item)?.id;
	const picked = useRef<(() => void) | undefined>(undefined);
	return (
		<RowSheet
			data={{ "data-sidebar-move": "" }}
			Icon={LayersIcon}
			line={t("moveTo")}
			onClose={() => {
				setRailState({ moving: undefined });
				picked.current?.();
			}}
			title={name}
		>
			{({ close }) => {
				const pick = (act: () => void) => () => {
					picked.current = act;
					close();
				};
				return (
					<RowList>
						{sections.map((section) => (
							<ActionRow
								data={{ "data-sidebar-move-to": section.id }}
								Icon={section.id === now ? CheckIcon : LayersIcon}
								key={section.id}
								label={section.name}
								onChoose={pick(() => void change(assign(sections, item, section.id)))}
								plain
							/>
						))}
						{now === undefined ? null : (
							<ActionRow
								data={{ "data-sidebar-move-to": "none" }}
								Icon={ArrowDownwardIcon}
								label={t("noSection")}
								onChoose={pick(() => void change(assign(sections, item, undefined)))}
								plain
							/>
						)}
						{sections.length >= SECTIONS_MAX ? null : (
							<ActionRow
								data={{ "data-sidebar-move-to": "new" }}
								Icon={AddIcon}
								label={t("newSectionWith")}
								onChoose={pick(() => void create(t("newSection"), item))}
							/>
						)}
					</RowList>
				);
			}}
		</RowSheet>
	);
}

export const RAIL_PARTS: readonly CodingRailSection[] = [
	// Just above the rail's own places (50).
	{ slot: "body", part: sidebarSectionsPlugin.id("sections"), order: 45, component: SectionsPart },
];

/** "Move to section…" on the sidebar's top rows, right after Move…. */
export const MOVE_TO_SECTION: RailAction = {
	id: sidebarSectionsPlugin.id("move"),
	title: messages.message("moveTo"),
	order: 41,
	icon: LayersIcon,
	appliesTo: (row) => row.kind === "workspace" && isTopRow(row.workspace),
	run: async (row) => {
		// Once the row's menu closed: on a phone it is a sheet, and closing it would close one opened above it.
		setTimeout(() => setRailState({ moving: { item: row.workspace, name: row.name } }));
	},
};
