// PROTOTYPE — throwaway. Variant A, "Flat rows", of the prototype "a Park and a shared problem in
// 'Needs you'" (WR-Q13 of wayfinder ticket #1767). "Needs you" stays one flat list, as layout D has
// it. A Park is one row with its cause on the second line, and its controls show on hover. A shared
// problem is one row at the top; a click goes to the place of the fix. Delete this file with the
// other layout-prototype files.

import { SidebarContent, SidebarGroup, SidebarMenu } from "@cogwork/ui/components/sidebar";
import { RiAlertLine } from "@remixicon/react";

import type { Thread } from "./layout-prototype-data";
import { waitReasonOf } from "./layout-prototype-needs-you-data";
import { byRecentActivity, NeedsYouEntry, SummaryRow } from "./layout-prototype-needs-you-rows";
import { useNeedsYou } from "./layout-prototype-needs-you-state";
import { runLabel, RunRow } from "./layout-prototype-runs-list";

export function FlatNeedsYou() {
  const { actions, meta } = useNeedsYou();
  const parks = meta.groups.flatMap((group) => group.parks);
  return (
    <SidebarContent>
      <SidebarGroup className="px-2 py-1">
        <SidebarMenu className="gap-0.5">
          {meta.problems.map((problem) => (
            <SummaryRow
              key={problem.id}
              mark={<RiAlertLine className="text-warning-foreground" />}
              title={problem.title}
              count={`${problem.waiting.length} wait`}
              active={false}
              onClick={() => actions.fix(problem.id)}
            >
              {problem.fix} in {problem.place}
            </SummaryRow>
          ))}
          {byRecentActivity([...meta.asks, ...parks]).map((thread) => (
            <NeedsYouEntry key={thread.id} thread={thread} />
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  );
}

export function FlatQueued({ entries }: { entries: ReadonlyArray<Thread> }) {
  const { state } = useNeedsYou();
  return (
    <SidebarMenu className="gap-0.5">
      {entries.map((thread) => (
        <RunRow
          key={thread.id}
          thread={thread}
          activeOn="chat"
          detail={`${waitReasonOf(thread, state.fixedProblems)} · ${runLabel(thread)}`}
        />
      ))}
    </SidebarMenu>
  );
}
