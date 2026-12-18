// PROTOTYPE — throwaway. Variant C, "One row, detail in the main view", of the prototype "a Park and
// a shared problem in 'Needs you'" (WR-Q13 of wayfinder ticket #1767). The sidebar has one row for a
// shared problem and one row for the Parks with the same cause. A click opens a page in the main
// view: the cause, the Runs or the Work items that wait, and the actions. A Park that is alone in
// its cause stays a row of its thread. Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cogwork/ui/components/empty";
import { SidebarContent, SidebarGroup, SidebarMenu } from "@cogwork/ui/components/sidebar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cogwork/ui/components/table";
import type { ReactNode } from "react";

import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { PageMain } from "./layout-prototype-frame";
import {
  hasManyParks,
  type OpenProblem,
  type ParkGroup,
  waitGroups,
  waitReasonOf,
} from "./layout-prototype-needs-you-data";
import {
  byRecentActivity,
  CauseMark,
  EntryRow,
  NeedsYouEntry,
  ProblemMark,
  runLabel,
  SummaryRow,
} from "./layout-prototype-needs-you-rows";
import { useNeedsYou } from "./layout-prototype-needs-you-state";
import { PlacePrototypeBar } from "./layout-prototype-runs-bar";

const problemKey = (problem: OpenProblem) => `problem:${problem.id}`;
const causeKey = (group: ParkGroup) => `cause:${group.cause}`;

const workflowsOf = (threads: ReadonlyArray<Thread>) =>
  [...new Set(threads.flatMap((thread) => (thread.run ? [thread.run.workflow] : [])))].join(", ");

function ProblemSummary({ problem }: { problem: OpenProblem }) {
  const { state, actions } = useNeedsYou();
  const key = problemKey(problem);
  return (
    <SummaryRow
      mark={<ProblemMark />}
      title={problem.title}
      count={`${problem.waiting.length} wait`}
      active={state.openCause === key}
      onClick={() => actions.openCause(key)}
    >
      {workflowsOf(problem.waiting)}
    </SummaryRow>
  );
}

export function SummaryNeedsYou() {
  const { state, actions, meta } = useNeedsYou();
  const singleParks = meta.groups.filter((group) => !hasManyParks(group)).flatMap((group) => group.parks);
  return (
    <SidebarContent>
      <SidebarGroup className="px-2 py-1">
        <SidebarMenu className="gap-0.5">
          {meta.problems.map((problem) => (
            <ProblemSummary key={problem.id} problem={problem} />
          ))}
          {meta.groups.filter(hasManyParks).map((group) => (
            <SummaryRow
              key={group.cause}
              mark={<CauseMark />}
              title={group.cause}
              count={`${group.parks.length} Runs`}
              active={state.openCause === causeKey(group)}
              onClick={() => actions.openCause(causeKey(group))}
            >
              {workflowsOf(group.parks)}
            </SummaryRow>
          ))}
          {byRecentActivity([...meta.asks, ...singleParks]).map((thread) => (
            <NeedsYouEntry key={thread.id} thread={thread} />
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  );
}

/** The group "Queued" of Runs: one row for a shared problem, and one row for each other Work item. */
export function SummaryQueued({ entries }: { entries: ReadonlyArray<Thread> }) {
  const { state, meta } = useNeedsYou();
  const held = meta.problems.filter((problem) =>
    waitGroups(entries, state.fixedProblems).some((group) => group.reason === problem.title),
  );
  const heldReasons = held.map((problem) => problem.title);
  const others = entries.filter((thread) => !heldReasons.includes(waitReasonOf(thread, state.fixedProblems)));
  return (
    <SidebarMenu className="gap-0.5">
      {held.map((problem) => (
        <ProblemSummary key={problem.id} problem={problem} />
      ))}
      {others.map((thread) => (
        <EntryRow
          key={thread.id}
          thread={thread}
          detail={`${waitReasonOf(thread, state.fixedProblems)} · ${runLabel(thread)}`}
        />
      ))}
    </SidebarMenu>
  );
}

function PageFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <PageMain
      bar={<PlacePrototypeBar />}
      title={
        <>
          <span className="text-muted-foreground">Needs you</span>
          <span className="px-3 text-muted-foreground/50">/</span>
          {title}
        </>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-6">{children}</div>
      </div>
    </PageMain>
  );
}

/** `children`: the actions for all that the page lists. */
function PageHeader({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <header className="flex items-start gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="text-lg font-medium">{title}</h1>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      {children}
    </header>
  );
}

function ThreadLink({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  return (
    <Button
      variant="link"
      className="h-auto p-0 font-medium text-foreground"
      onClick={() => actions.openThread(thread.id)}
    >
      {thread.title}
    </Button>
  );
}

function CausePage({ group }: { group: ParkGroup }) {
  const { actions } = useNeedsYou();
  const ids = group.parks.map((thread) => thread.id);
  return (
    <PageFrame title={group.cause}>
      <PageHeader
        title={group.cause}
        detail={`${group.parks.length} Runs ended with work left. Cogwork starts no new Run for these Work items until new input arrives.`}
      >
        <Button size="sm" variant="outline" onClick={() => actions.settle(ids)}>
          Settle all
        </Button>
        <Button size="sm" onClick={() => actions.tryAgain(ids)}>
          Try again all
        </Button>
      </PageHeader>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Run</TableHead>
            <TableHead>Work item</TableHead>
            <TableHead>What the agent said</TableHead>
            <TableHead className="text-end">Ended</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {group.parks.map((thread) => (
            <TableRow key={thread.id}>
              <TableCell>
                <ThreadLink thread={thread} />
              </TableCell>
              <TableCell className="text-muted-foreground">{runLabel(thread)}</TableCell>
              <TableCell className="whitespace-normal">{thread.run?.outcome}</TableCell>
              <TableCell className="text-end text-muted-foreground tabular-nums">{thread.time}</TableCell>
              <TableCell className="text-end">
                <Button size="xs" variant="ghost" onClick={() => actions.settle([thread.id])}>
                  Settle
                </Button>
                <Button size="xs" variant="ghost" onClick={() => actions.tryAgain([thread.id])}>
                  Try again
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </PageFrame>
  );
}

function ProblemPage({ problem }: { problem: OpenProblem }) {
  const { actions } = useNeedsYou();
  return (
    <PageFrame title={problem.title}>
      <PageHeader
        title={problem.title}
        detail={`${problem.waiting.length} Work items wait. ${problem.detail}`}
      >
        <Button size="sm" onClick={() => actions.fix(problem.id)}>
          {problem.fix}
        </Button>
      </PageHeader>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Work item</TableHead>
            <TableHead>Workflow</TableHead>
            <TableHead>Trigger</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {problem.waiting.map((thread) => (
            <TableRow key={thread.id}>
              <TableCell>
                <ThreadLink thread={thread} />
              </TableCell>
              <TableCell className="text-muted-foreground">{runLabel(thread)}</TableCell>
              <TableCell className="text-muted-foreground">{thread.run?.trigger}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </PageFrame>
  );
}

/** The main view of variant C. A cause or a problem that no longer holds shows that nothing waits. */
export function NeedsYouPage() {
  const { state, meta } = useNeedsYou();
  const problem = meta.problems.find((candidate) => problemKey(candidate) === state.openCause);
  const group = meta.groups.find((candidate) => causeKey(candidate) === state.openCause);
  if (problem) return <ProblemPage problem={problem} />;
  if (group) return <CausePage group={group} />;
  return (
    <PageMain bar={<PlacePrototypeBar />} title="Needs you">
      <Empty className="min-h-0 flex-1">
        <EmptyHeader>
          <EmptyTitle>Nothing waits here</EmptyTitle>
          <EmptyDescription>The Runs started again, or the problem is fixed.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </PageMain>
  );
}
