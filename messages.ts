// The plugin's texts people read.

import { sidebarSectionsPlugin } from "./plugin.ts";

export const messages = sidebarSectionsPlugin.messages({
	en: {
		newSection: "New section",
		moveTo: "Move to section…",
		noSection: "No section",
		newSectionWith: "New section…",
		sectionMenu: (name: string) => `Actions for section ${name}`,
		rename: "Rename",
		nameLabel: "Section name",
		up: "Move up",
		down: "Move down",
		remove: "Delete section",
		empty: "Drag folders here",
		named: (name: string) => name,
		projects: "Projects",
		otherProjects: "Other projects",
		sandboxProjects: "Sandbox projects",
		inSandbox: (project: string) => (project === "" ? "In a sandbox" : `${project} in a sandbox`),
	},
	de: {
		newSection: "Neuer Abschnitt",
		moveTo: "In Abschnitt verschieben…",
		noSection: "Kein Abschnitt",
		newSectionWith: "Neuer Abschnitt…",
		sectionMenu: (name: string) => `Aktionen für Abschnitt ${name}`,
		rename: "Umbenennen",
		nameLabel: "Name des Abschnitts",
		up: "Nach oben",
		down: "Nach unten",
		remove: "Abschnitt löschen",
		empty: "Ordner hierher ziehen",
		named: (name: string) => name,
		projects: "Projekte",
		otherProjects: "Weitere Projekte",
		sandboxProjects: "Sandbox-Projekte",
		inSandbox: (project: string) => (project === "" ? "In einer Sandbox" : `${project} in einer Sandbox`),
	},
});
