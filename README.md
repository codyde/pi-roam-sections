# Sidebar sections

Create your own named sections in the sidebar and sort top-level folders and sessions into them, by drag or from a row's menu. Personal and visual only: nothing moves, and access and settings stay the same.

## Install

On Pi's Plugins page, choose **Add plugin** and enter:

```text
git:github.com/codyde/pi-roam-sections@release
```

It needs Pi Roam 1.12 or newer, and git on the computer Pi runs on (macOS offers to install it).

## Use

- The ⋯ beside **New** has **New section**; type its name and press Enter.
- Drag a folder or session onto a section, or choose **Move to section…** in its row menu (right-click, or ⋯).
- Drag it back to the main list, or choose **No section**, to take it out.
- The start screen's project menu has the same sections, and lists other plugins' ways to start there, such as a session in
  a sandbox.
- A section's label folds it. Its ⋯ renames, reorders or deletes it; its rows then return to the main list.

Sections are yours alone and follow you to every browser you sign in on; folds are kept per device. Only rows at the
sidebar's top level go into sections: not what is inside a project, nor documents and boards. A pinned session stays in
Pinned.

## How it works

`rail.tsx` draws the sidebar's own Places tree once per section, over a model listing only that section's rows. Moved rows
are hidden in the main list by a stylesheet matching `[data-coding-places]` and `[data-coding-item]`: if a Pi update renames
those, rows show twice, and none is lost. `new-menu.ts` adds
**New section** to a menu that takes no plugin's items, by its `data-coding-new-*` markers. `sections.ts` has the stored preference and its changes.

`place-menu.tsx` draws the groups of Pi's command menu in place of Pi's own (`CommandGroup`), the same but for the project
menu, whose rows it sorts into the sections. The rows stay Pi's. Other plugins' ways to start are the actions they give the
sidebar's rows beside Pi's New (`CodingRailActions`, orders 20 to 29) that apply to the place chosen; one that applies to a
plugin's own kind of place is also what picking such a place does.

## Develop

Needs Node 26.15.1 or newer. The Pi app has one: `/Applications/Pi Roam.app/Contents/Resources/runtime/node/bin`.


```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
```

`npm run test:page` runs the view in a page of a real browser: it needs Chrome or Chromium (`CHROMIUM_BIN` names one it
doesn't find by itself).
