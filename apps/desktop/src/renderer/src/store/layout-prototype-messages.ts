// PROTOTYPE — throwaway. The local state of the messages of the chat home layout prototype (wayfinder
// ticket #1535): the check of a copy button, and the text that the person selected in a reply.
// Delete this file with the other layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

/** B5, C2: a copy button shows a check for a short time after the copy. Keyed by the button. */
export const messageCopiedAtom = Atom.family((_button: string) => Atom.make(false));

/** C5: the selection in a reply, and the viewport position of its toolbar. */
export interface ReplySelection {
  readonly rowId: string;
  readonly messageId: string;
  readonly text: string;
  readonly left: number;
  readonly top: number;
  /** The selection is near the top of the window, so the toolbar shows below it. */
  readonly below: boolean;
}

export const replySelectionAtom = Atom.make<ReplySelection | null>(null);
