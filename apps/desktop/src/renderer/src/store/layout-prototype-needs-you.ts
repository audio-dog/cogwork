// PROTOTYPE — throwaway. The in-memory state of the prototype "a Park and a shared problem in 'Needs
// you'" (WR-Q13 of wayfinder ticket #1767): the variant, and the shared problems that the person
// fixed. The variants are of layout D. "off" is layout D as the maintainer accepted it, and it is
// the variant of each other layout. Delete this file with the other layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

import { placeVariantOf } from "./layout-prototype-runs";

export type NeedsYouVariant = "off" | "A" | "B" | "C";

const needsYouVariants: ReadonlyArray<NeedsYouVariant> = ["A", "B", "C"];

export const needsYouVariantOf = (search: { readonly layout?: string; readonly needsYou?: string }) => {
  const named = needsYouVariants.find((variant) => variant === search.needsYou) ?? "off";
  return placeVariantOf(search.layout) === "D" ? named : "off";
};

export const layoutPrototypeNeedsYouAtoms = {
  fixedProblems: Atom.make<ReadonlyArray<string>>([]),
};
