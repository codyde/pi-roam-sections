// Every change of the sections, as pure functions.
import assert from "node:assert/strict";
import { it } from "node:test";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { add, assign, remove, rename, Sections, sectionOf, shift } from "../sections.ts";

const TWO = add(add([], "a", "Plugins"), "b", "Remote Agents");

it("keeps an item in one section at most, and in none once taken out", () => {
	const first = assign(TWO, "skydeck", "a");
	assert.equal(sectionOf(first, "skydeck")?.id, "a");
	const moved = assign(first, "skydeck", "b");
	assert.deepEqual(
		moved.map(({ items }) => items),
		[[], ["skydeck"]],
	);
	assert.deepEqual(assign(moved, "skydeck", "b"), moved);
	assert.equal(sectionOf(assign(moved, "skydeck", undefined), "skydeck"), undefined);
});

it("renames, orders and deletes; an empty name and a move past the end change nothing", () => {
	assert.equal(rename(TWO, "a", "  Tools ")[0]?.name, "Tools");
	assert.equal(rename(TWO, "a", "  "), TWO);
	assert.deepEqual(
		shift(TWO, "b", -1).map(({ id }) => id),
		["b", "a"],
	);
	assert.equal(shift(TWO, "b", 1), TWO);
	assert.deepEqual(
		remove(TWO, "a").map(({ id }) => id),
		["b"],
	);
});

it("makes values the preference takes", () => {
	assert.equal(checkValue(Sections.schema, assign(TWO, "skydeck", "a")), undefined);
});
