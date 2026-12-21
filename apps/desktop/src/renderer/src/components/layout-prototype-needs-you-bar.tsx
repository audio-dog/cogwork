// PROTOTYPE — throwaway. The controls of the prototype bar for the prototype "a Park and a shared
// problem in 'Needs you'" (WR-Q13 of wayfinder ticket #1767): the variant, and its notes. It is not
// part of the design that a person judges. Delete this file with the other layout-prototype files.

import type { NeedsYouVariant } from "../store/layout-prototype-needs-you";
import { useNeedsYouVariant } from "./layout-prototype-needs-you-state";
import { type CyclerOption, PrototypeArrowKeys, PrototypeCycler, PrototypeNotes } from "./prototype-switcher";

const needsYouVariants: ReadonlyArray<CyclerOption<NeedsYouVariant> & { readonly note: string }> = [
  {
    key: "off",
    name: "Accepted list",
    note: "Layout D as the maintainer accepted it, with the decided words. No Park controls, and no shared problem.",
  },
  {
    key: "A",
    name: "Flat rows",
    note: 'One flat list. A Park is a row with its cause; "Try again" and Settle show on hover. A shared problem is one row at the top, and a click goes to its fix.',
  },
  {
    key: "B",
    name: "Groups by cause",
    note: 'Groups with a heading: problems, threads that wait for an answer, one group for each cause with more than one Park, the other Parks. A cause has one "Try again" for all its Parks. A problem has its fix as a button.',
  },
  {
    key: "C",
    name: "Detail in the main view",
    note: "One row for a shared problem, and one row for the Parks with the same cause. A click opens a page in the main view with the Runs, or the Work items that wait, and the actions.",
  },
];

export function NeedsYouCycler() {
  const { variant, setVariant } = useNeedsYouVariant();
  return (
    <>
      <PrototypeCycler label="Needs you" options={needsYouVariants} current={variant} onSelect={setVariant} />
      <PrototypeArrowKeys
        label="Needs you"
        options={needsYouVariants}
        current={variant}
        onSelect={setVariant}
      />
    </>
  );
}

export function NeedsYouNotes() {
  return (
    <PrototypeNotes title='A Park and a shared problem in "Needs you"'>
      <dl className="flex flex-col gap-2 text-sm">
        {needsYouVariants.map((variant) => (
          <div key={variant.key} className="grid grid-cols-[2rem_1fr] gap-2">
            <dt className="text-muted-foreground">{variant.key}</dt>
            <dd>
              <span className="font-medium">{variant.name}.</span> {variant.note}
            </dd>
          </div>
        ))}
        <div className="grid grid-cols-[2rem_1fr] gap-2">
          <dt className="text-muted-foreground">All</dt>
          <dd>
            Open "Needs you", then "Runs" for the group "Queued". A Park is a Run that ended with work left.
            Settle of its thread is the dismiss. The banner of its thread has "Try again". The layout is D.
          </dd>
        </div>
      </dl>
    </PrototypeNotes>
  );
}
