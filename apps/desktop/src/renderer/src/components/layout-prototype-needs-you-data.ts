// PROTOTYPE — throwaway. The mock data of the prototype "a Park and a shared problem in 'Needs you'"
// (WR-Q13 of wayfinder ticket #1767): more Parks, a plan that waits, more Work items in the queue,
// and one shared problem. Delete this file with the other layout-prototype files.

import type { Harness, RunRecord, Thread } from "./layout-prototype-data";
import { isPark, isQueuedRun } from "./layout-prototype-runs-data";

interface RunThreadSeed {
  readonly id: string;
  readonly title: string;
  readonly project: string;
  readonly harness: Harness;
  readonly time: string;
  readonly activity?: Thread["activity"];
  readonly unread?: true;
  readonly run: Omit<RunRecord, "personTookPart">;
}

const modelOf: Record<Harness, string> = { claude: "Opus 5", codex: "GPT-5.6", cursor: "Composer 2.5" };

const runThread = (seed: RunThreadSeed): Thread => ({
  id: seed.id,
  title: seed.title,
  project: seed.project,
  worktree: null,
  harness: seed.harness,
  model: modelOf[seed.harness],
  activity: seed.activity ?? "idle",
  shelf: "active",
  time: seed.time,
  unread: seed.unread ?? false,
  run: { ...seed.run, personTookPart: false },
});

const checkStillRed = "The check is still red";
const claudeSignedOut = "Claude is signed out";

const seeds: ReadonlyArray<RunThreadSeed> = [
  {
    id: "p-check-1",
    title: "Welcome Banner Check",
    project: "colony",
    harness: "claude",
    time: "18m",
    unread: true,
    run: {
      workflow: "Follow-up",
      trigger: "Checks failed on #3358",
      item: "PR #3358",
      state: "failed",
      notDone: true,
      outcome: "The agent reported done, and the check is still red",
      parkCause: checkStillRed,
    },
  },
  {
    id: "p-check-2",
    title: "Lint Rule For Barrel Files",
    project: "colony",
    harness: "claude",
    time: "25m",
    run: {
      workflow: "Follow-up",
      trigger: "Checks failed on #3349",
      item: "PR #3349",
      state: "failed",
      notDone: true,
      outcome: "The test needs a secret that the Run does not have",
      parkCause: checkStillRed,
    },
  },
  {
    id: "p-check-3",
    title: "Structure Check Timeout",
    project: "cogwork",
    harness: "codex",
    time: "2h",
    run: {
      workflow: "Follow-up",
      trigger: "Checks failed on #1766",
      item: "PR #1766",
      state: "failed",
      notDone: true,
      outcome: "The agent reported done, and the check is still red",
      parkCause: checkStillRed,
    },
  },
  {
    id: "p-limit",
    title: "Thread Store Measurements",
    project: "cogwork",
    harness: "claude",
    time: "3h",
    activity: "failed",
    run: {
      workflow: "Implement",
      trigger: "ready-for-agent label on #1729",
      item: "#1729",
      state: "failed",
      outcome: "The 5th Run for this item in 24 hours",
      parkCause: "5 Runs in 24 hours",
    },
  },
  {
    id: "p-not-done",
    title: "Tooltip Delay Report",
    project: "colony",
    harness: "claude",
    time: "50m",
    unread: true,
    run: {
      workflow: "Triage",
      trigger: "New Linear issue",
      item: "REC-4630",
      state: "failed",
      notDone: true,
      outcome: "The issue has no steps that show the problem",
      parkCause: "The agent did not do it",
    },
  },
  {
    id: "p-plan",
    title: "Checkpoint And Rewind",
    project: "cogwork",
    harness: "claude",
    time: "7m",
    unread: true,
    run: {
      workflow: "Implement",
      trigger: "ready-for-agent label on #1741",
      item: "#1741",
      state: "waiting",
      planReady: true,
      outcome: "A plan is ready",
    },
  },
  {
    id: "f-no-park",
    title: "Stale Lease Sweep",
    project: "cogwork",
    harness: "codex",
    time: "5h",
    activity: "failed",
    run: {
      workflow: "Implement",
      trigger: "ready-for-agent label on #1688",
      item: "#1688",
      state: "failed",
      outcome: "The time limit of 2 hours",
    },
  },
  {
    id: "q-claude-3",
    title: "Second Harness Account",
    project: "cogwork",
    harness: "claude",
    time: "",
    run: {
      workflow: "Implement",
      trigger: "ready-for-agent label on #1747",
      item: "#1747",
      state: "queued",
      outcome: "",
      waitReason: claudeSignedOut,
    },
  },
  {
    id: "q-claude-4",
    title: "Onboarding Copy Review",
    project: "colony",
    harness: "claude",
    time: "",
    run: {
      workflow: "Triage",
      trigger: "New Linear issue",
      item: "REC-4633",
      state: "queued",
      outcome: "",
      waitReason: claudeSignedOut,
    },
  },
  {
    id: "q-claude-5",
    title: "Empty State Illustration",
    project: "colony",
    harness: "claude",
    time: "",
    run: {
      workflow: "Triage",
      trigger: "New Linear issue",
      item: "REC-4634",
      state: "queued",
      outcome: "",
      waitReason: claudeSignedOut,
    },
  },
  {
    id: "q-slot",
    title: "Harness Limit Reads",
    project: "cogwork",
    harness: "codex",
    time: "",
    run: {
      workflow: "Implement",
      trigger: "ready-for-agent label on #1748",
      item: "#1748",
      state: "queued",
      outcome: "",
      waitReason: "No free slot",
    },
  },
  {
    id: "q-retry",
    title: "Rate Limit On Sync",
    project: "clanker-forge",
    harness: "codex",
    time: "",
    run: {
      workflow: "Follow-up",
      trigger: "Checks failed on #212",
      item: "PR #212",
      state: "queued",
      outcome: "",
      waitReason: "Retry at 14:05",
    },
  },
];

export const needsYouThreads: ReadonlyArray<Thread> = seeds.map(runThread);

const needsYouThreadIds = new Set(needsYouThreads.map((thread) => thread.id));

export const isNeedsYouThread = (thread: Thread) => needsYouThreadIds.has(thread.id);

/** WM-07: "Try again" starts a new Run in the thread of the Run that ended. The Park goes. */
export const retried = (thread: Thread): Thread => ({
  ...thread,
  activity: "working",
  shelf: "active",
  time: "now",
  unread: false,
  run: thread.run && {
    workflow: thread.run.workflow,
    trigger: "Try again",
    item: thread.run.item,
    state: "working",
    outcome: "Trying again",
    personTookPart: thread.run.personTookPart,
  },
});

/** NW-04, NW-07: a problem of a thing that Runs share. It is not a state of one Work item. */
interface SharedProblem {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly fix: string;
  readonly place: string;
}

const sharedProblems: ReadonlyArray<SharedProblem> = [
  {
    id: "claude-signed-out",
    title: claudeSignedOut,
    detail: "The Runs of these Work items start when Claude is signed in.",
    fix: "Sign in",
    place: "Settings · Harnesses",
  },
];

const reasonAfterTheFix = "No free slot";

export const waitReasonOf = (thread: Thread, fixedProblems: ReadonlyArray<string>) => {
  const reason = thread.run?.waitReason ?? reasonAfterTheFix;
  const fixed = sharedProblems.some(
    (problem) => problem.title === reason && fixedProblems.includes(problem.id),
  );
  return fixed ? reasonAfterTheFix : reason;
};

export interface OpenProblem extends SharedProblem {
  readonly waiting: ReadonlyArray<Thread>;
}

const waitingFor = (problem: SharedProblem, threads: ReadonlyArray<Thread>) =>
  threads.filter((thread) => isQueuedRun(thread) && thread.run?.waitReason === problem.title);

const openProblem =
  (threads: ReadonlyArray<Thread>, fixedProblems: ReadonlyArray<string>) => (problem: SharedProblem) =>
    fixedProblems.includes(problem.id) ? [] : [{ ...problem, waiting: waitingFor(problem, threads) }];

export const openProblems = (threads: ReadonlyArray<Thread>, fixedProblems: ReadonlyArray<string>) =>
  sharedProblems.flatMap(openProblem(threads, fixedProblems));

/** WM-A9: the Parks with the same cause are one group. */
export interface ParkGroup {
  readonly cause: string;
  readonly parks: ReadonlyArray<Thread>;
}

export const parkGroups = (threads: ReadonlyArray<Thread>) => {
  const parks = threads.filter(isPark);
  const causes = [...new Set(parks.map((thread) => thread.run?.parkCause ?? ""))];
  return causes.map((cause) => ({
    cause,
    parks: parks.filter((thread) => thread.run?.parkCause === cause),
  }));
};

export const hasManyParks = (group: ParkGroup) => group.parks.length > 1;

export interface WaitGroup {
  readonly reason: string;
  readonly entries: ReadonlyArray<Thread>;
}

export const waitGroups = (queued: ReadonlyArray<Thread>, fixedProblems: ReadonlyArray<string>) => {
  const reasons = [...new Set(queued.map((thread) => waitReasonOf(thread, fixedProblems)))];
  return reasons.map((reason) => ({
    reason,
    entries: queued.filter((thread) => waitReasonOf(thread, fixedProblems) === reason),
  }));
};
