// PROTOTYPE — throwaway. The local state of the cards of single tools of the chat home layout
// prototype (wayfinder ticket #1535): the plan card, the HTML render, and the worktree setup card.
// Each family is keyed by the tool call id. No atom is kept alive.
// Delete this file with the other layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

/** C12: the person expanded a long plan. */
export const planExpandedAtom = Atom.family((_callId: string) => Atom.make(false));
/** C12: "Copied!" shows for 2 s after a copy. */
export const planCopiedAtom = Atom.family((_callId: string) => Atom.make(false));
/** C12: the "Save plan to workspace" dialog. */
export const planSaveOpenAtom = Atom.family((_callId: string) => Atom.make(false));
/** C12: the mock save runs. */
export const planSavingAtom = Atom.family((_callId: string) => Atom.make(false));

/** C17: the zoom of the full-screen preview, from 0.5 to 2. */
export const htmlRenderZoomAtom = Atom.family((_callId: string) => Atom.make(1));
/** C17: the height of the page in a frame, after the frame loads. Keyed by call id and frame. */
export const htmlRenderContentHeightAtom = Atom.family((_frameKey: string) =>
  Atom.make<number | undefined>(undefined),
);
