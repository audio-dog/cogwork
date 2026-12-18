// PROTOTYPE — throwaway. The in-memory state of the prototype "the Workflows and the Runs in the main
// layout" (wayfinder ticket #1755): the filters that find a Run. Delete this file with the other
// layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

import type { RunGroupId } from "../components/layout-prototype-runs-data";

export type PlaceVariant = "A" | "B" | "C";

const placeVariants: ReadonlyArray<PlaceVariant> = ["A", "B", "C"];

export const placeVariantOf = (value: string | undefined): PlaceVariant =>
  placeVariants.find((variant) => variant === value) ?? "A";

export type ListFilter = "all" | "chats" | "runs" | "needs-you";

export const layoutPrototypeRunsAtoms = {
  group: Atom.make<RunGroupId | "all">("all"),
  workflow: Atom.make<string | null>(null),
  listFilter: Atom.make<ListFilter>("all"),
};
