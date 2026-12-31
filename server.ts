// The server's part: it declares the person's preference, which the preferences plugin keeps and checks.

// roam-test: keeps no state

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { Sections } from "./sections.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [Sections]);
});
