// PROTOTYPE — throwaway. The prototype "a Park and a shared problem in 'Needs you'" (WR-Q13 of
// wayfinder ticket #1767), in layout D: three variants of the list "Needs you" and of the group
// "Queued" of Runs, switchable with the search param `needsYou`. The question: how do a Park and a
// shared problem show, and where are "Try again" and the fix of a shared problem? Delete this file
// with the other layout-prototype files.

import { SidebarContent, SidebarMenu } from "@cogwork/ui/components/sidebar";

import type { NeedsYouVariant } from "../store/layout-prototype-needs-you";
import type { Thread } from "./layout-prototype-data";
import { NeedsYouEntry } from "./layout-prototype-needs-you-rows";
import { useNeedsYouVariant } from "./layout-prototype-needs-you-state";
import { FlatNeedsYou, FlatQueued } from "./layout-prototype-needs-you-variant-a";
import { GroupedNeedsYou, GroupedQueued } from "./layout-prototype-needs-you-variant-b";
import { SummaryNeedsYou, SummaryQueued } from "./layout-prototype-needs-you-variant-c";
import type { RunGroupId } from "./layout-prototype-runs-data";
import { RunGroup, useRunGroups } from "./layout-prototype-runs-list";

const variants = {
  A: { NeedsYou: FlatNeedsYou, Queued: FlatQueued },
  B: { NeedsYou: GroupedNeedsYou, Queued: GroupedQueued },
  C: { NeedsYou: SummaryNeedsYou, Queued: SummaryQueued },
} as const;

// Layout D shows these lists only while a variant is on.
const listsOf = (variant: NeedsYouVariant) => variants[variant === "off" ? "A" : variant];

export function NeedsYouList() {
  const { variant } = useNeedsYouVariant();
  const { NeedsYou } = listsOf(variant);
  return <NeedsYou />;
}

function GroupRows({ group, runs }: { group: RunGroupId; runs: ReadonlyArray<Thread> }) {
  const { variant } = useNeedsYouVariant();
  const { Queued } = listsOf(variant);
  if (group === "queued") return <Queued entries={runs} />;
  return (
    <SidebarMenu className="gap-0.5">
      {runs.map((thread) => (
        <NeedsYouEntry key={thread.id} thread={thread} />
      ))}
    </SidebarMenu>
  );
}

export function RunsList() {
  const groups = useRunGroups();
  return (
    <SidebarContent>
      {groups.map((group) => (
        <RunGroup key={group.id} label={group.label} count={group.runs.length}>
          <GroupRows group={group.id} runs={group.runs} />
        </RunGroup>
      ))}
    </SidebarContent>
  );
}
