// PROTOTYPE — throwaway. The in-memory state of the chrome around the open thread of the chat home
// layout prototype (wayfinder ticket #1535): the thread details card, find in thread, the minimap,
// and the title. The thread itself is in `layout-prototype-chat.ts`.
// Delete this file with the other layout-prototype files.

import { useAtom } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";

export const layoutPrototypeChromeAtoms = {
  /** G2: the choices of "Choose what to show" that differ from the default, by item id. */
  detailsItems: Atom.keepAlive(Atom.make<Readonly<Record<string, boolean>>>({})),
  /** A17: the turn whose preview shows: under the pointer, or under the keyboard focus. */
  minimapActive: Atom.make<number | null>(null),
  /** C13: the number of matches of the last search. */
  findMatches: Atom.make(0),
  /** G1: the thread action menu of the title is open. */
  titleMenuOpen: Atom.make(false),
  /** G1: "Thread title cannot be empty" shows. */
  titleWarning: Atom.make(false),
};

export const useDetailsItems = () => useAtom(layoutPrototypeChromeAtoms.detailsItems);
export const useMinimapActive = () => useAtom(layoutPrototypeChromeAtoms.minimapActive);
export const useFindMatches = () => useAtom(layoutPrototypeChromeAtoms.findMatches);
export const useTitleMenuOpen = () => useAtom(layoutPrototypeChromeAtoms.titleMenuOpen);
export const useTitleWarning = () => useAtom(layoutPrototypeChromeAtoms.titleWarning);
