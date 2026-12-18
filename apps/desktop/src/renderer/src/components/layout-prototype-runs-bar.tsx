// PROTOTYPE — throwaway. The controls of the prototype bar for wayfinder ticket #1755: the variant
// of the place of the Workflows and the Runs, and its notes. It is not part of the design that a
// person judges. Delete this file with the other layout-prototype files.

import type { PlaceVariant } from "../store/layout-prototype-runs";
import { NeedsYouCycler, NeedsYouNotes } from "./layout-prototype-needs-you-bar";
import { usePlaceVariant } from "./layout-prototype-runs-state";
import {
  type CyclerOption,
  PrototypeArrowKeys,
  PrototypeCycler,
  PrototypeNotes,
  PrototypeSwitcher,
} from "./prototype-switcher";

const placeVariants: ReadonlyArray<CyclerOption<PlaceVariant> & { readonly note: string }> = [
  {
    key: "A",
    name: "Sidebar modes",
    note: "Three tabs at the top of the sidebar: Threads, Runs, Workflows. Each tab changes the list. The main view shows what the list opens.",
  },
  {
    key: "B",
    name: "One list",
    note: "One list of threads and Runs. Filters above it: All, Chats, Runs, Needs you. The Workflows are a section at the bottom of the sidebar.",
  },
  {
    key: "C",
    name: "Runs page",
    note: "Three entries above the thread list: Needs you, Runs, Workflows. Runs opens a table with filters in the main view.",
  },
  {
    key: "D",
    name: "Combined",
    note: "The one list of B, with its filters on one row; a narrow sidebar turns them into one menu. The Workflows button at the bottom of the sidebar opens the Workflows as in A.",
  },
];

/**
 * Layout D is the decided layout, and it has the prototype of "Needs you": its cycler takes the arrow
 * keys there. In layouts A, B and C the arrow keys step through the layouts.
 */
export function LayoutCycler() {
  const { variant, setVariant } = usePlaceVariant();
  if (variant === "D") {
    return (
      <>
        <PrototypeCycler label="Layout" options={placeVariants} current={variant} onSelect={setVariant} />
        <NeedsYouCycler />
      </>
    );
  }
  return (
    <>
      <PrototypeCycler label="Layout" options={placeVariants} current={variant} onSelect={setVariant} />
      <PrototypeArrowKeys label="Layout" options={placeVariants} current={variant} onSelect={setVariant} />
    </>
  );
}

export function PlaceNotes() {
  return (
    <PrototypeNotes title="The Workflows and the Runs in the main layout">
      <dl className="flex flex-col gap-2 text-sm">
        {placeVariants.map((variant) => (
          <div key={variant.key} className="grid grid-cols-[1.5rem_1fr] gap-2">
            <dt className="text-muted-foreground">{variant.key}</dt>
            <dd>
              <span className="font-medium">{variant.name}.</span> {variant.note}
            </dd>
          </div>
        ))}
        <div className="grid grid-cols-[1.5rem_1fr] gap-2">
          <dt className="text-muted-foreground">All</dt>
          <dd>
            A Run opens in the main view: its thread, below the Run banner. The Workflow editor opens in the
            main view, with the chat agent at the right.
          </dd>
        </div>
      </dl>
    </PrototypeNotes>
  );
}

/** The bar of a main view that has no thread and no Workflow. */
export function PlacePrototypeBar() {
  return (
    <PrototypeSwitcher>
      <LayoutCycler />
      <NeedsYouNotes />
    </PrototypeSwitcher>
  );
}
