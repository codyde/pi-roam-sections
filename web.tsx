// The page's part: the sections in the coding app's sidebar and in the start screen's project menu, and "Move to section…" in its row menus.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, componentOf } from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { CommandGroup } from "@earendil-works/pi-roam/v1/web/commands";
import { messages } from "./messages.ts";
import { MenuGroup } from "./place-menu.tsx";
import { MOVE_TO_SECTION, RAIL_PARTS } from "./rail.tsx";

export default defineFacet((_host, self) => {
	self.contribute(CodingRailSections, RAIL_PARTS);
	self.contribute(CodingRailActions, [MOVE_TO_SECTION]);
	self.contribute(Components, [componentOf(CommandGroup, MenuGroup, { replaces: true })]);
	self.contribute(Translations, messages.translations);
});
