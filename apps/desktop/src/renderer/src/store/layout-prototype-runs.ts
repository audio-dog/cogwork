// PROTOTYPE — throwaway. The in-memory state of the prototype "the Workflows and the Runs in the main
// layout" (wayfinder ticket #1755): the filters that find a Run. They stay while the Workflows are
// open, so the list comes back as the person left it. Delete this file with the other
// layout-prototype files.

import * as Atom from "effect/reactivity/Atom";

import type { RunGroupId } from "../components/layout-prototype-runs-data";

export type PlaceVariant = "A" | "B" | "C" | "D";

const placeVariants: ReadonlyArray<PlaceVariant> = ["A", "B", "C", "D"];

export const placeVariantOf = (value: string | undefined): PlaceVariant =>
  placeVariants.find((variant) => variant === value) ?? "D";

export type ListFilter = "all" | "chats" | "runs" | "needs-you";

export const layoutPrototypeRunsAtoms = {
  group: Atom.keepAlive(Atom.make<RunGroupId | "all">("all")),
  workflow: Atom.keepAlive(Atom.make<string | null>(null)),
  listFilter: Atom.keepAlive(Atom.make<ListFilter>("all")),
};
