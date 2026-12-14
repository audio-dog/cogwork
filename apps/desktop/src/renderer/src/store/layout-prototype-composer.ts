// PROTOTYPE — throwaway. The in-memory state of the composer of the chat home layout prototype
// (wayfinder ticket #1535): what the composer shows around the draft, which `useChatSession()` does
// not hold. No atom is kept alive, so the state starts again when a person leaves the prototype.
// Delete this file with the other layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

import type { Harness } from "../components/layout-prototype-data";

/** The tab of the rail of the model picker. `null` is the Harness of the model of the thread. */
export type PickerTab = Harness | "favorites" | null;

/** Where the Permissions popover opens: the chip in the footer, or the footer of the model picker. */
export type PermissionsAnchor = "chip" | "picker" | null;

export const layoutPrototypeComposerAtoms = {
  /** The caret in the draft. The `@`, `$` and `/` menus read the token before it. */
  caret: Atom.make(0),
  /** The highlighted row of the open menu. */
  menuIndex: Atom.make(0),
  /** The menu that Escape closed, as `rangeStart:kind`. It stays closed until the token changes. */
  dismissedTrigger: Atom.make<string | null>(null),
  /** CO-30: the person message that ↑ recalled, counted from the newest. */
  historyIndex: Atom.make<number | null>(null),
  modelPickerOpen: Atom.make(false),
  pickerTab: Atom.make<PickerTab>(null),
  pickerQuery: Atom.make(""),
  favoriteModels: Atom.make<ReadonlyArray<string>>(["Opus 5", "GPT-5.6"]),
  permissionsOpen: Atom.make<PermissionsAnchor>(null),
  /** TC-02: the queue shows every message, not only the first ones. */
  queueShowAll: Atom.make(false),
  /** TC-06: the last Stop has waited 10 seconds for the stream to end, so Stop works again. */
  stopTimedOut: Atom.make(false),
  /** CO-13: the citation whose comment popover is open. */
  citationEditing: Atom.make<string | null>(null),
};
