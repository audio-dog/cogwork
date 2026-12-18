// PROTOTYPE — throwaway. Variant B, "Groups by cause", of the prototype "a Park and a shared problem
// in 'Needs you'" (WR-Q13 of wayfinder ticket #1767). "Needs you" has groups with a heading: the
// shared problems, the threads that wait for an answer, one group for each cause that has more than
// one Park, and the other Parks. The heading of a cause has one action for all its Parks (WM-A9),
// and a shared problem has its fix as a button. Delete this file with the other layout-prototype
// files.

import { Button } from "@cogwork/ui/components/button";
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
} from "@cogwork/ui/components/sidebar";
import type { ReactNode } from "react";

import type { Thread } from "./layout-prototype-data";
import {
  hasManyParks,
  type OpenProblem,
  type ParkGroup,
  type WaitGroup,
  waitGroups,
} from "./layout-prototype-needs-you-data";
import { EntryRow, ParkRow, ProblemMark, runLabel } from "./layout-prototype-needs-you-rows";
import { useNeedsYou } from "./layout-prototype-needs-you-state";

function GroupHeading({ label, count, children }: { label: string; count: number; children?: ReactNode }) {
  return (
    <SidebarGroupLabel className="gap-2 pr-0">
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {children}
      <span className="font-normal tabular-nums">{count}</span>
    </SidebarGroupLabel>
  );
}

/** A shared problem is not a thread, so its row opens nothing: it names the problem and has the fix. */
function ProblemLine({ problem }: { problem: OpenProblem }) {
  const { actions } = useNeedsYou();
  return (
    <SidebarMenuItem className="flex items-center gap-2 rounded-md px-2 py-1.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
      <ProblemMark />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{problem.title}</span>
        <span className="truncate text-xs text-muted-foreground">
          {problem.waiting.length} Work items wait · {problem.place}
        </span>
      </span>
      <Button size="xs" variant="outline" onClick={() => actions.fix(problem.id)}>
        {problem.fix}
      </Button>
    </SidebarMenuItem>
  );
}

function CauseGroup({ group }: { group: ParkGroup }) {
  const { actions } = useNeedsYou();
  return (
    <SidebarGroup className="px-2 py-1">
      <GroupHeading label={group.cause} count={group.parks.length}>
        <Button
          size="xs"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => actions.tryAgain(group.parks.map((thread) => thread.id))}
        >
          Try again
        </Button>
      </GroupHeading>
      <SidebarMenu className="gap-0.5">
        {group.parks.map((thread) => (
          <ParkRow key={thread.id} thread={thread} detail={`${runLabel(thread)} · ${thread.run?.outcome}`} />
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

export function GroupedNeedsYou() {
  const { meta } = useNeedsYou();
  const singleParks = meta.groups.filter((group) => !hasManyParks(group)).flatMap((group) => group.parks);
  return (
    <SidebarContent>
      {meta.problems.length > 0 && (
        <SidebarGroup className="px-2 py-1">
          <GroupHeading label="Problems" count={meta.problems.length} />
          <SidebarMenu className="gap-0.5">
            {meta.problems.map((problem) => (
              <ProblemLine key={problem.id} problem={problem} />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      )}
      {meta.asks.length > 0 && (
        <SidebarGroup className="px-2 py-1">
          <GroupHeading label="Waiting for your answer" count={meta.asks.length} />
          <SidebarMenu className="gap-0.5">
            {meta.asks.map((thread) => (
              <EntryRow key={thread.id} thread={thread} detail={runLabel(thread)} />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      )}
      {meta.groups.filter(hasManyParks).map((group) => (
        <CauseGroup key={group.cause} group={group} />
      ))}
      {singleParks.length > 0 && (
        <SidebarGroup className="px-2 py-1">
          <GroupHeading label="Ended with work left" count={singleParks.length} />
          <SidebarMenu className="gap-0.5">
            {singleParks.map((thread) => (
              <ParkRow
                key={thread.id}
                thread={thread}
                detail={`${thread.run?.parkCause} · ${runLabel(thread)}`}
              />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      )}
    </SidebarContent>
  );
}

function WaitHeading({ group }: { group: WaitGroup }) {
  const { actions, meta } = useNeedsYou();
  const problem = meta.problems.find((candidate) => candidate.title === group.reason);
  return (
    <div className="flex h-7 items-center gap-2 px-2 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0">
      {problem && <ProblemMark />}
      <span className="min-w-0 flex-1 truncate">{group.reason}</span>
      {problem && (
        <Button size="xs" variant="outline" onClick={() => actions.fix(problem.id)}>
          {problem.fix}
        </Button>
      )}
      <span className="tabular-nums">{group.entries.length}</span>
    </div>
  );
}

/** The group "Queued" of Runs: one small heading for each reason, and the fix at a shared problem. */
export function GroupedQueued({ entries }: { entries: ReadonlyArray<Thread> }) {
  const { state } = useNeedsYou();
  return (
    <>
      {waitGroups(entries, state.fixedProblems).map((group) => (
        <div key={group.reason}>
          <WaitHeading group={group} />
          <SidebarMenu className="gap-0.5">
            {group.entries.map((thread) => (
              <EntryRow key={thread.id} thread={thread} detail={runLabel(thread)} />
            ))}
          </SidebarMenu>
        </div>
      ))}
    </>
  );
}
