// The start screen's project menu ("Where the session is made"), laid out as the sidebar is: no project, the ways to start
// that other plugins offer there, then each section's folders under its name, then the rest. The menu and its page are
// Pi's; only the group that draws the rows is ours, so every row is still Pi's own: its pick, the arrows and the search
// work as they did. While something is typed the rows stay in one list, best match first.
//
// Other plugins' ways to start are the actions they give the sidebar's rows (`CodingRailActions`) beside its own New
// (orders 20 to 29): the ones for the place chosen now, by the plugin's own words. None of them knows this plugin.

import { type MessageData, PI_WORKSPACE, Pi, type RolePlaceRow, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { messages as codingMessages, Project } from "@earendil-works/pi-roam/v1/coding";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	CheckIcon,
	useAction,
	useLinks,
	useMessageText,
	useRegistry,
	useRolePlaces,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions, type RailAction, type RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { CommandItem, type CommandItemProps, useCommandMenuQuery } from "@earendil-works/pi-roam/v1/web/commands";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { cloneElement, isValidElement, type ReactElement, type ReactNode, useId, useState } from "react";
import { messages } from "./messages.ts";
import styles from "./place-menu.module.css";
import { type Section, Sections } from "./sections.ts";

type GroupProps = { readonly title: MessageData; readonly children: ReactNode };
type Item = ReactElement<CommandItemProps>;

const PLACES_TITLE = JSON.stringify(codingMessages.message("whereTitle"));
const MAKES_SESSION = { makes: SessionWorkspace } as const;
const NO_ACTIONS: readonly RailAction[] = [];

/** `CommandGroup`'s implementation: Pi's own look, and the project menu's rows sorted into the sidebar's groups. */
export function MenuGroup({ title, children }: GroupProps) {
	// With no row of Pi's too: what is typed may name a way to start alone.
	if (JSON.stringify(title) === PLACES_TITLE) return <Places items={itemsOf(children)} title={title} />;
	return <Group title={title}>{children}</Group>;
}

function Group({ title, children }: GroupProps) {
	const text = useMessageText();
	const id = useId();
	return (
		// A listbox's group of options is a role no element has.
		// biome-ignore lint/a11y/useSemanticElements: see above
		<div aria-labelledby={id} className={styles.group} data-command-group="" role="group">
			<div className={styles.heading} id={id}>
				{text(title)}
			</div>
			{children}
		</div>
	);
}

/** The rows in `children`, their keys as they were given: a place's row has its id for one. */
function itemsOf(children: ReactNode): Item[] {
	if (Array.isArray(children)) return children.flatMap((child: ReactNode) => itemsOf(child));
	return isValidElement<CommandItemProps>(children) ? [children] : [];
}

const INFO = ["info"] as const;

type PlacesProps = { readonly items: readonly Item[]; readonly title: MessageData };

function Places(props: PlacesProps) {
	// A list of places asks for Pi by its id.
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	// Not known yet: Pi's own list, rather than one that moves under the pointer.
	if (pi.kind !== "ready") return <Group title={props.title}>{props.items}</Group>;
	return <Sorted {...props} pi={pi.held.data.info.workspace} />;
}

function Sorted({ items, title, pi }: PlacesProps & { readonly pi: WorkspaceId }) {
	const [sections] = usePreference(Sections);
	const query = useCommandMenuQuery();
	const text = useMessageText();
	const links = useLinks();
	const action = useAction();
	const actions = useRegistry(CodingRailActions) ?? NO_ACTIONS;
	const held = useRolePlaces(pi, MAKES_SESSION);
	const [last, setLast] = useState<RolePlaceRow>();
	const places = new Map<string, RolePlaceRow>(
		held.kind === "ready" ? held.rows.map((row) => [row.workspace, row]) : [],
	);
	if (held.kind !== "ready") return <Group title={title}>{items}</Group>;

	const startsOn = (place: RolePlaceRow): readonly RailAction[] => {
		const row = rowOf(place);
		return actions.filter(({ order, appliesTo }) => order >= 20 && order < 30 && appliesTo?.(row) === true);
	};
	const run = (start: RailAction, place: RolePlaceRow) => () =>
		action.run((ctx) => start.run(rowOf(place), ctx, links));
	const placeOf = ({ key }: Item) => (key === null ? undefined : places.get(key));
	// A plugin's own kind of place starts sessions the plugin's way, where it has one: on this Mac is not what it is for.
	const owned = new Set<string | null>();
	const rows = items.map((item) => {
		const place = placeOf(item);
		if (place === undefined || place.kind === Pi.name || place.kind === Project.name) return item;
		const [own] = startsOn(place);
		if (own === undefined) return item;
		owned.add(item.key);
		return cloneElement(item, { onPick: run(own, place), onContinue: undefined });
	});
	const global = held.rows.find(({ kind }) => kind === Pi.name);
	const checked = items.find(({ props }) => props.icon === CheckIcon);
	// The chosen place's row goes while other words are typed: it is still the one chosen.
	const found = checked === undefined ? undefined : placeOf(checked);
	if (found !== undefined && found.workspace !== last?.workspace) setLast(found);
	const chosen = found ?? last ?? global;
	const project = chosen === undefined || chosen.kind === Pi.name ? "" : chosen.name;
	const typing = query.trim() !== "";
	const starts = (chosen === undefined ? [] : startsOn(chosen))
		.filter((start) => rankLabel(query, text(start.title)) > 0)
		.map((start) => (
			<CommandItem
				hint={typing && project !== "" ? project : undefined}
				icon={start.icon}
				key={start.id}
				onPick={chosen === undefined ? () => {} : run(start, chosen)}
				title={text(start.title)}
			/>
		));
	if (typing)
		return (
			<Group title={title}>
				{rows}
				{starts}
			</Group>
		);
	const first = rows.filter((item) => item.key === global?.workspace);
	const inSections = sections
		.map((section) => ({ section, rows: rows.filter((item) => isIn(section, placeOf(item))) }))
		.filter((group) => group.rows.length > 0);
	const shown = new Set<Item>([...first, ...inSections.flatMap((group) => group.rows)]);
	const rest = rows.filter((item) => !shown.has(item) && !owned.has(item.key));
	const elsewhere = rows.filter((item) => !shown.has(item) && owned.has(item.key));
	return (
		<>
			{first.length === 0 ? null : <Group title={title}>{first}</Group>}
			{starts.length === 0 ? null : <Group title={messages.message("inSandbox", project)}>{starts}</Group>}
			{inSections.map((group) => (
				<Group key={group.section.id} title={messages.message("named", group.section.name)}>
					{group.rows}
				</Group>
			))}
			{rest.length === 0 ? null : (
				<Group title={messages.message(inSections.length === 0 ? "projects" : "otherProjects")}>{rest}</Group>
			)}
			{elsewhere.length === 0 ? null : <Group title={messages.message("sandboxProjects")}>{elsewhere}</Group>}
		</>
	);
}

/** Whether `place`, or a place it is in, is in `section`: a section holds the sidebar's top rows, and what is in them. */
const isIn = (section: Section, place: RolePlaceRow | undefined): boolean =>
	place?.path.some(({ workspace }) => section.items.includes(workspace)) === true ||
	(place !== undefined && section.items.includes(place.workspace));

/** `place` as the sidebar's actions take a row. */
const rowOf = ({ workspace, kind, name, path }: RolePlaceRow): RailRow => ({
	kind: "workspace",
	workspace,
	workspaceKind: kind,
	name,
	path: path.map((step) => step.workspace),
	presence: { kind: "inert" } as never,
	access: undefined,
});
