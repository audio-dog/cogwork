// PROTOTYPE — throwaway. The prototype "a Park and a shared problem in 'Needs you'" (WR-Q13 of
// wayfinder ticket #1767), in layout D: three variants of the list "Needs you" and of the group
// "Queued" of Runs, switchable with the search param `needsYou`. The question: how do a Park and a
// shared problem show, and where are "Try again" and the fix of a shared problem? Delete this file
// with the other layout-prototype files.

import { SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarMenu } from "@cogwork/ui/components/sidebar";

import type { Thread } from "./layout-prototype-data";
import { EntryRow, NeedsYouEntry, runLabel } from "./layout-prototype-needs-you-rows";
import { useNeedsYouVariant } from "./layout-prototype-needs-you-state";
import { FlatNeedsYou, FlatQueued } from "./layout-prototype-needs-you-variant-a";
import { GroupedNeedsYou, GroupedQueued } from "./layout-prototype-needs-you-variant-b";
import { SummaryNeedsYou, SummaryQueued } from "./layout-prototype-needs-you-variant-c";
import { type RunGroupId, runGroups, runsInGroup } from "./layout-prototype-runs-data";
import { useRunFilters } from "./layout-prototype-runs-state";

const variants = {
  A: { NeedsYou: FlatNeedsYou, Queued: FlatQueued },
  B: { NeedsYou: GroupedNeedsYou, Queued: GroupedQueued },
  C: { NeedsYou: SummaryNeedsYou, Queued: SummaryQueued },
} as const;

export function NeedsYouList() {
  const { variant } = useNeedsYouVariant();
  const { NeedsYou } = variants[variant];
  return <NeedsYou />;
}

function GroupRows({ group, runs }: { group: RunGroupId; runs: ReadonlyArray<Thread> }) {
  const { variant } = useNeedsYouVariant();
  const { Queued } = variants[variant];
  if (group === "queued") return <Queued entries={runs} />;
  if (group === "needs-you") {
    return (
      <SidebarMenu className="gap-0.5">
        {runs.map((thread) => (
          <NeedsYouEntry key={thread.id} thread={thread} />
        ))}
      </SidebarMenu>
    );
  }
  return (
    <SidebarMenu className="gap-0.5">
      {runs.map((thread) => (
        <EntryRow key={thread.id} thread={thread} detail={runLabel(thread)} />
      ))}
    </SidebarMenu>
  );
}

/** The list of Runs of layout D, with the Parks and the group "Queued" of the variant. */
export function RunsList() {
  const { allGroups } = useRunFilters();
  const groups = runGroups
    .map((group) => ({ ...group, runs: runsInGroup(allGroups, group.id) }))
    .filter((group) => group.runs.length > 0);
  return (
    <SidebarContent>
      {groups.map((group) => (
        <SidebarGroup key={group.id} className="px-2 py-1">
          <SidebarGroupLabel className="gap-2">
            <span className="min-w-0 flex-1">{group.label}</span>
            <span className="font-normal tabular-nums">{group.runs.length}</span>
          </SidebarGroupLabel>
          <GroupRows group={group.id} runs={group.runs} />
        </SidebarGroup>
      ))}
    </SidebarContent>
  );
}
