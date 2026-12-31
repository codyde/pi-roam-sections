// Another plugin's way to start, given to the sidebar's rows beside Pi's New: what the project menu lists too.

import { defineFacet, Pi, plugin, Translations } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { CodingRailActions } from "@earendil-works/pi-roam/v1/web/coding";

const starts = plugin("test-starts");
const messages = starts.messages({ en: { start: "New session on Mars" } });

export default defineFacet((_host, self) => {
	self.contribute(CodingRailActions, [
		{
			id: starts.id("start"),
			title: messages.message("start"),
			order: 21,
			appliesTo: (row) =>
				row.kind === "workspace" && (row.workspaceKind === Pi.name || row.workspaceKind === Project.name),
			run: async (row) => {
				document.documentElement.dataset.startedAt = row.name;
			},
		},
	]);
	self.contribute(Translations, messages.translations);
});
