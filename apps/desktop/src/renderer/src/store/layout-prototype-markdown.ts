// PROTOTYPE — throwaway. The local state of the Markdown of the chat home layout prototype
// (wayfinder ticket #1535): copy feedback, line wrap, diagram views, image previews. Each atom
// belongs to one rendered element, keyed by its `useId`, and is disposed with it.
// Delete this file with the other layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

export interface PreviewImage {
  readonly src: string;
  readonly name: string;
}

/** C16: the images of one message, the one that shows, and its width when zoomed to 2x. */
export interface ImagePreview {
  readonly images: ReadonlyArray<PreviewImage>;
  readonly index: number;
  readonly zoomedWidth: number | undefined;
}

export const markdownAtoms = {
  copied: Atom.family((_key: string) => Atom.make(false)),
  wrapped: Atom.family((_key: string) => Atom.make(false)),
  showCode: Atom.family((_key: string) => Atom.make(false)),
  diagramError: Atom.family((_key: string) => Atom.make<string | undefined>(undefined)),
  diagramAttempt: Atom.family((_key: string) => Atom.make(0)),
  imageFailed: Atom.family((_src: string) => Atom.make(false)),
  imagePreview: Atom.family((_key: string) => Atom.make<ImagePreview | undefined>(undefined)),
};
