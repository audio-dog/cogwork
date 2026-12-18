// PROTOTYPE — throwaway mock data for the chat home layout prototype (wayfinder ticket #1535).
// Nothing here reads the daemon. Delete this file with the other layout-prototype files.

export type Harness = "claude" | "codex" | "cursor";

/** The status of a thread row, with the names that t3code gives them. */
export type ThreadActivity = "working" | "waiting" | "approval" | "input" | "failed" | "idle";

/** Where the person put the thread. An archived thread is in no list of the sidebar. */
export type ThreadShelf = "pinned" | "active" | "snoozed" | "settled" | "archived";

export type RunState = "working" | "waiting" | "queued" | "completed" | "cancelled" | "failed";

export interface RunRecord {
  readonly workflow: string;
  readonly trigger: string;
  readonly item: string;
  readonly state: RunState;
  readonly outcome: string;
  /** CM-A3: a person sent a message in the thread of the Run, or pinned it. */
  readonly personTookPart: boolean;
  /** WM-41: the Run ended with a failed result of the agent. Its `state` is "failed". */
  readonly notDone?: true;
  /** WM-06: a plan waits for the person. Its `state` is "waiting". */
  readonly planReady?: true;
  /** WM-46: the cause of the Park. A Run that ended and has no cause is not a Park. */
  readonly parkCause?: string;
  /** NW-22: why the Work item waits in the queue. */
  readonly waitReason?: string;
}

export interface ThreadParent {
  readonly id: string;
  readonly relation: "fork" | "side chat" | "Subagent";
}

export interface Thread {
  readonly id: string;
  readonly title: string;
  readonly project: string | null;
  /** The branch of the worktree. `null` is the current checkout of the Project. */
  readonly worktree: string | null;
  readonly harness: Harness;
  readonly model: string;
  readonly activity: ThreadActivity;
  readonly shelf: ThreadShelf;
  /** The time of the last activity. A thread that works or waits: how long. A snoozed thread: the time to its wake. */
  readonly time: string;
  readonly unread: boolean;
  readonly parent?: ThreadParent;
  readonly run?: RunRecord;
  /** The thread has no worktree, and the checkout of the Project is on a different branch now. */
  readonly checkedOutElsewhere?: true;
  /** D3, portable handoff: the Harness that the thread had before. */
  readonly handedOffFrom?: Harness;
  readonly terminalProcesses?: number;
}

export interface Project {
  readonly name: string;
  /** The hue of the Project mark, in degrees. t3code gives each Project a colour. */
  readonly hue: number;
}

export const projects: ReadonlyArray<Project> = [
  { name: "cogwork", hue: 45 },
  { name: "colony", hue: 255 },
  { name: "clanker-forge", hue: 85 },
];

const words = /[\p{L}\p{N}]+/gu;

/** `projectMonogram` of t3code: the first letter, then the first letter of the last word, or the last letter. */
export const projectMonogram = (name: string) => {
  const parts = name.match(words) ?? [];
  const first = parts[0] ?? "P";
  const second = parts.length > 1 ? (parts.at(-1) ?? first) : (first.at(-1) ?? first);
  return `${first[0]}${second[0]}`.toUpperCase();
};

export const threads: ReadonlyArray<Thread> = [
  {
    id: "t-layout",
    title: "Chat Home Layout",
    project: "cogwork",
    worktree: "chat-home-layout",
    harness: "claude",
    model: "Opus 5",
    activity: "working",
    shelf: "pinned",
    time: "2m",
    unread: false,
    terminalProcesses: 1,
  },
  {
    id: "t-workflows",
    title: "Review each agent pull request",
    project: "cogwork",
    worktree: null,
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "active",
    time: "now",
    unread: false,
  },
  {
    id: "t-formatting",
    title: "Reply Formatting",
    project: "cogwork",
    worktree: null,
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "active",
    time: "1m",
    unread: false,
  },
  {
    id: "t-approval",
    title: "Flaky Banner Scenario",
    project: "cogwork",
    worktree: "paused-banner-fix",
    harness: "codex",
    model: "GPT-5.6",
    activity: "approval",
    shelf: "active",
    time: "3m",
    unread: true,
  },
  {
    id: "t-input",
    title: "Project Term Rename",
    project: "cogwork",
    worktree: "project-term",
    harness: "claude",
    model: "Sonnet 5.5",
    activity: "input",
    shelf: "active",
    time: "12m",
    unread: true,
  },
  {
    id: "t-fork",
    title: "Minimap Left Side",
    project: "cogwork",
    worktree: "chat-home-layout",
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "active",
    time: "8m",
    unread: true,
    parent: { id: "t-layout", relation: "fork" },
    handedOffFrom: "codex",
  },
  {
    id: "t-colony-menu",
    title: "Section Menu Jump",
    project: "colony",
    worktree: null,
    harness: "codex",
    model: "GPT-5.6",
    activity: "idle",
    shelf: "active",
    time: "2h",
    unread: false,
    checkedOutElsewhere: true,
  },
  {
    id: "t-failed",
    title: "Cursor Publish Tool",
    project: "cogwork",
    worktree: "publish-tool-cursor",
    harness: "cursor",
    model: "Composer 2.5",
    activity: "failed",
    shelf: "active",
    time: "3h",
    unread: false,
  },
  {
    id: "t-working-2",
    title: "Steer Scenario",
    project: "cogwork",
    worktree: "steer-scenario",
    harness: "codex",
    model: "GPT-5.6",
    activity: "working",
    shelf: "active",
    time: "1m",
    unread: false,
  },
  {
    id: "t-background",
    title: "Electron Cache Bisect",
    project: "cogwork",
    worktree: null,
    harness: "cursor",
    model: "Composer 2.5",
    activity: "waiting",
    shelf: "active",
    time: "21m",
    unread: false,
  },
  {
    id: "t-snoozed",
    title: "Drizzle Update",
    project: "cogwork",
    worktree: "drizzle-rc7",
    harness: "codex",
    model: "GPT-5.6",
    activity: "idle",
    shelf: "snoozed",
    time: "3d",
    unread: false,
  },
  {
    id: "t-forge-lint",
    title: "Lint Rule Pack",
    project: "clanker-forge",
    worktree: null,
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "active",
    time: "1d",
    unread: false,
  },
  {
    id: "t-scratch",
    title: "Linear Key Regex",
    project: null,
    worktree: null,
    harness: "claude",
    model: "Sonnet 5.5",
    activity: "idle",
    shelf: "settled",
    time: "5h",
    unread: false,
  },
  {
    id: "t-settled-adr",
    title: "ADR 0055 Wording",
    project: "cogwork",
    worktree: null,
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "settled",
    time: "1d",
    unread: false,
  },
  {
    id: "t-settled-data",
    title: "Data Folder Sort",
    project: "cogwork",
    worktree: "data-folder-kinds",
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "settled",
    time: "2d",
    unread: false,
  },
  {
    id: "r-follow-up",
    title: "Welcome Card Order",
    project: "colony",
    worktree: "rec-4506",
    harness: "claude",
    model: "Opus 5",
    activity: "working",
    shelf: "active",
    time: "4m",
    unread: false,
    run: {
      workflow: "Follow-up",
      trigger: "Review comment on #3361",
      item: "PR #3361",
      state: "working",
      outcome: "Addressing 3 review comments",
      personTookPart: false,
    },
  },
  {
    id: "r-implement",
    title: "Open Instance Command",
    project: "cogwork",
    worktree: "open-instance",
    harness: "codex",
    model: "GPT-5.6",
    activity: "approval",
    shelf: "active",
    time: "9m",
    unread: true,
    run: {
      workflow: "Implement",
      trigger: "ready-for-agent label on #1720",
      item: "#1720",
      state: "waiting",
      outcome: "Needs approval",
      personTookPart: false,
    },
  },
  {
    id: "r-triage",
    title: "Panel Focus Loss",
    project: "colony",
    worktree: null,
    harness: "claude",
    model: "Sonnet 5.5",
    activity: "idle",
    shelf: "active",
    time: "12m",
    unread: false,
    run: {
      workflow: "Triage",
      trigger: "New Linear issue",
      item: "REC-4621",
      state: "completed",
      outcome: "Labeled ready-for-agent",
      personTookPart: true,
    },
  },
  {
    id: "r-cancelled",
    title: "CLI Output Recorder",
    project: "cogwork",
    worktree: "record-cli-output",
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "active",
    time: "40m",
    unread: true,
    run: {
      workflow: "Implement",
      trigger: "ready-for-agent label on #1693",
      item: "#1693",
      state: "cancelled",
      outcome: "Stopped by you",
      personTookPart: false,
      parkCause: "You stopped the Run",
    },
  },
  {
    id: "r-queued-1",
    title: "Completion Card",
    project: "colony",
    worktree: null,
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "active",
    time: "",
    unread: false,
    run: {
      workflow: "Follow-up",
      trigger: "Review comment on #3364",
      item: "PR #3364",
      state: "queued",
      outcome: "1st in queue",
      personTookPart: false,
      waitReason: "Claude is signed out",
    },
  },
  {
    id: "r-queued-2",
    title: "Progress Fill Match",
    project: "colony",
    worktree: null,
    harness: "claude",
    model: "Opus 5",
    activity: "idle",
    shelf: "active",
    time: "",
    unread: false,
    run: {
      workflow: "Follow-up",
      trigger: "Review comment on #3366",
      item: "PR #3366",
      state: "queued",
      outcome: "2nd in queue",
      personTookPart: false,
      waitReason: "Claude is signed out",
    },
  },
  {
    id: "r-failed",
    title: "Run 1533 Retro",
    project: "cogwork",
    worktree: null,
    harness: "cursor",
    model: "Composer 2.5",
    activity: "failed",
    shelf: "active",
    time: "1h",
    unread: false,
    run: {
      workflow: "Retro",
      trigger: "Run finished",
      item: "#1533",
      state: "failed",
      outcome: "Failed after 3 restarts",
      personTookPart: false,
      parkCause: "The Harness stopped 3 times",
    },
  },
  {
    id: "r-input",
    title: "Release Notes Wording",
    project: "cogwork",
    worktree: "release-notes",
    harness: "claude",
    model: "Opus 5",
    activity: "input",
    shelf: "active",
    time: "6m",
    unread: true,
    run: {
      workflow: "Review",
      trigger: "Pull request #1771 opened",
      item: "PR #1771",
      state: "waiting",
      outcome: "Needs input",
      personTookPart: false,
    },
  },
  {
    id: "r-done",
    title: "Sidebar Count Badge",
    project: "colony",
    worktree: "rec-4612",
    harness: "codex",
    model: "GPT-5.6",
    activity: "idle",
    shelf: "active",
    time: "3h",
    unread: true,
    run: {
      workflow: "Implement",
      trigger: "ready-for-agent label on REC-4612",
      item: "REC-4612",
      state: "completed",
      outcome: "Opened PR #3370",
      personTookPart: false,
    },
  },
];

export const threadById = (id: string) => threads.find((thread) => thread.id === id) ?? threads[0];

export const needsPerson = (thread: Thread) =>
  thread.activity === "approval" || thread.activity === "input" || thread.run?.state === "cancelled";

export const chatThreads = threads.filter((thread) => !thread.run);
export const runThreads = threads.filter((thread) => thread.run);
/** CM-A3: the sidebar holds the threads in which a person took part. */
export const runThreadsOfThePerson = runThreads.filter((thread) => thread.run?.personTookPart);
export const attentionThreads = threads.filter(needsPerson);

export const attentionReason = (thread: Thread) => {
  if (thread.run?.state === "cancelled") return "Stopped";
  if (thread.activity === "approval") return "Needs approval";
  return "Needs input";
};

export interface TraceStep {
  readonly title: string;
  readonly detail?: string;
}

export type TimelineEntry =
  | { readonly kind: "person"; readonly id: string; readonly text: string; readonly steer?: true }
  | { readonly kind: "trigger"; readonly id: string; readonly trigger: string; readonly text: string }
  | { readonly kind: "agent"; readonly id: string; readonly text: string }
  | {
      readonly kind: "work";
      readonly id: string;
      readonly summary: string;
      readonly steps: ReadonlyArray<TraceStep>;
      readonly running: boolean;
    }
  | { readonly kind: "marker"; readonly id: string; readonly text: string }
  | { readonly kind: "approval"; readonly id: string; readonly command: string; readonly reason: string }
  | {
      readonly kind: "question";
      readonly id: string;
      readonly question: string;
      readonly choices: ReadonlyArray<string>;
    };

export interface QueuedMessage {
  readonly id: string;
  readonly text: string;
  readonly state: "pending" | "not-delivered";
}

export interface BackgroundWorkItem {
  readonly id: string;
  readonly kind: "command" | "Subagent";
  readonly title: string;
  readonly elapsed: string;
  readonly needsPerson: boolean;
}

export interface Conversation {
  readonly entries: ReadonlyArray<TimelineEntry>;
  readonly queued: ReadonlyArray<QueuedMessage>;
  readonly backgroundWork: ReadonlyArray<BackgroundWorkItem>;
}

const layoutConversation: Conversation = {
  entries: [
    {
      kind: "person",
      id: "m1",
      text: "Build three layout options for the chat home screen. Use t3code as the reference and stick to @cogwork/ui components.",
    },
    {
      kind: "work",
      id: "w1",
      summary: "Read 14 files",
      running: false,
      steps: [
        { title: "Read", detail: ".repos/t3code/apps/web/src/components/Sidebar.tsx" },
        { title: "Read", detail: ".repos/t3code/apps/web/src/components/chat/ChatHeader.tsx" },
        { title: "Searched", detail: "isListedThreadLineage" },
      ],
    },
    {
      kind: "agent",
      id: "m2",
      text: "t3code's shell has three regions: the thread sidebar, the chat column, and a tabbed right panel. I'll start with the sidebar, then the chat column.",
    },
    {
      kind: "trigger",
      id: "m3",
      trigger: "Weekdays at 9:00",
      text: "List this project's pull requests that are waiting for review.",
    },
    {
      kind: "agent",
      id: "m4",
      text: "Two are waiting: #1722 and #1723. Back to the layout.",
    },
    { kind: "person", id: "m5", text: "Show worktree groups too.", steer: true },
    {
      kind: "work",
      id: "w2",
      summary: "Working",
      running: true,
      steps: [
        { title: "Edited", detail: "layout-prototype-variants.tsx" },
        { title: "Ran in background", detail: "pnpm typecheck" },
        { title: "Started subagent", detail: "Find the right panel tabs in t3code" },
      ],
    },
  ],
  queued: [
    { id: "q1", text: "Keep the minimap on the left.", state: "pending" },
    { id: "q2", text: "Use the wider content width.", state: "not-delivered" },
  ],
  backgroundWork: [
    { id: "b1", kind: "command", title: "pnpm typecheck", elapsed: "1m 12s", needsPerson: false },
    {
      id: "b2",
      kind: "Subagent",
      title: "Find the right panel tabs in t3code",
      elapsed: "48s",
      needsPerson: false,
    },
  ],
};

const openingEntries = (thread: Thread): ReadonlyArray<TimelineEntry> => {
  const first: TimelineEntry = thread.run
    ? { kind: "trigger", id: "o1", trigger: thread.run.trigger, text: thread.title }
    : { kind: "person", id: "o1", text: thread.title };
  return [
    first,
    {
      kind: "work",
      id: "o2",
      summary: "Read 6 files, ran 2 commands",
      running: false,
      steps: [
        { title: "Read", detail: "packages/engine/src/control-store-schema.ts" },
        { title: "Ran", detail: "pnpm --filter @cogwork/engine test" },
      ],
    },
    { kind: "agent", id: "o3", text: "Found the cause. Here's the change I'm going to make." },
  ];
};

const tailByActivity: Record<ThreadActivity, ReadonlyArray<TimelineEntry>> = {
  working: [
    {
      kind: "work",
      id: "x1",
      summary: "Working",
      running: true,
      steps: [{ title: "Editing", detail: "apps/desktop/src/renderer/src/components/feed.tsx" }],
    },
  ],
  approval: [
    {
      kind: "approval",
      id: "x1",
      command: "git push --force-with-lease origin HEAD",
      reason: "Rewrites a remote branch.",
    },
  ],
  input: [
    {
      kind: "question",
      id: "x1",
      question: "Keep the old name as an alias for one release?",
      choices: ["No alias", "Keep an alias"],
    },
  ],
  waiting: [
    {
      kind: "agent",
      id: "x1",
      text: "The bisect is running in the background. I'll report back when it's done.",
    },
  ],
  failed: [{ kind: "marker", id: "x1", text: "Agent process exited (code 1)" }],
  idle: [{ kind: "agent", id: "x1", text: "Done. Checks pass." }],
};

const runEndMarker = (run: RunRecord): ReadonlyArray<TimelineEntry> => {
  if (run.state === "completed") return [{ kind: "marker", id: "e1", text: "Run completed" }];
  if (run.state === "cancelled") return [{ kind: "marker", id: "e1", text: "Run stopped" }];
  if (run.state === "failed") return [{ kind: "marker", id: "e1", text: "Run failed" }];
  return [];
};

const continuedAfterRun: ReadonlyArray<TimelineEntry> = [
  { kind: "person", id: "c1", text: "Why ready-for-agent and not needs-info?" },
  {
    kind: "agent",
    id: "c2",
    text: "The report has repro steps and the expected result, and the cause is in one file. An agent can start without more information.",
  },
];

const backgroundBisect: ReadonlyArray<BackgroundWorkItem> = [
  {
    id: "b1",
    kind: "command",
    title: "git bisect run ./measure-cache.sh",
    elapsed: "21m",
    needsPerson: false,
  },
];

export const conversationOf = (thread: Thread): Conversation => {
  if (thread.id === "t-layout") return layoutConversation;
  const runTail = thread.run ? runEndMarker(thread.run) : [];
  const personTail = thread.run?.personTookPart ? continuedAfterRun : [];
  return {
    entries: [...openingEntries(thread), ...tailByActivity[thread.activity], ...runTail, ...personTail],
    queued: [],
    backgroundWork: thread.activity === "waiting" ? backgroundBisect : [],
  };
};
