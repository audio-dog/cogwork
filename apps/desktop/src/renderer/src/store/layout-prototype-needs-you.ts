// PROTOTYPE — throwaway. The in-memory state of the prototype "a Park and a shared problem in 'Needs
// you'" (WR-Q13 of wayfinder ticket #1767): the variant, and the shared problems that the person
// fixed. Delete this file with the other layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

export type NeedsYouVariant = "A" | "B" | "C";

const needsYouVariants: ReadonlyArray<NeedsYouVariant> = ["A", "B", "C"];

export const needsYouVariantOf = (value: string | undefined): NeedsYouVariant =>
  needsYouVariants.find((variant) => variant === value) ?? "A";

export const layoutPrototypeNeedsYouAtoms = {
  fixedProblems: Atom.make<ReadonlyArray<string>>([]),
};
