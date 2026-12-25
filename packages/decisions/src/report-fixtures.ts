import * as DateTime from "effect/DateTime";

import { printSpecFiles, printTicketBody, type SpecFile } from "./printed-view.ts";
import type { Evidence, LiveRunEvidence, ProofName, Ticket } from "./report.ts";
import { indexRows, type RowIndex } from "./row-index.ts";
import { type AcceptanceLine, type Feature, type Result, type Row, RowId } from "./row.ts";

const id = (text: string) => RowId.make(text);

const sources = ["https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697"];

export const renameFeature: Feature = {
  kind: "feature",
  id: id("TH-27"),
  ticket: 1523,
  system: "chat",
  words: "A person renames a thread.",
  sources,
  answer: "In",
  bears: [id("CM-12"), id("LP-44"), id("LP-45"), id("AS-01")],
  proof: "scenario",
};

export const renameLine: AcceptanceLine = {
  kind: "acceptance-line",
  id: id("TH-27.1"),
  ticket: 1537,
  system: "chat",
  words: "A person renames the thread. The sidebar shows the new name.",
  sources,
  feature: id("TH-27"),
  cites: [id("LP-44")],
  proof: "scenario",
};

export const pinFeature: Feature = {
  kind: "feature",
  id: id("TH-30"),
  ticket: 1523,
  system: "chat",
  words: "A person pins a thread.",
  reason: "No person asked for it.",
  sources,
  answer: "Later",
  bears: [],
  proof: { none: "The answer is Later." },
};

export const triggerFeature: Feature = {
  kind: "feature",
  id: id("AU-03"),
  ticket: 1523,
  system: "afk",
  words: "A Trigger starts a Run.",
  sources,
  answer: "In",
  bears: [],
  proof: "scenario",
};

const triggerLine: AcceptanceLine = {
  kind: "acceptance-line",
  id: id("AU-03.1"),
  ticket: 1538,
  system: "afk",
  words: "A check fails. The list shows a Run.",
  sources,
  feature: id("AU-03"),
  cites: [],
  proof: "scenario",
};

export const nameDecision: Row = {
  kind: "decision",
  id: id("CM-12"),
  ticket: 1525,
  system: "shared",
  words: "A thread keeps its name when the Harness changes.",
  reason: "The name belongs to the thread.",
  sources,
  proof: "module-test",
};

export const editItem: Row = {
  kind: "prototype-item",
  id: id("LP-44"),
  ticket: 1535,
  system: "chat",
  words: "A double-click on the name starts the edit.",
  sources,
  aspect: "behaviour",
  proof: { none: "The acceptance line TH-27.1 checks it." },
};

export const labelItem: Row = {
  kind: "prototype-item",
  id: id("LP-45"),
  ticket: 1535,
  system: "chat",
  words: 'The field has the label "Thread name".',
  sources,
  aspect: "words",
  proof: { none: "A picture compare checks it." },
};

export const emptyNameAssumption: Extract<Row, { readonly kind: "assumption" }> = {
  kind: "assumption",
  id: id("AS-01"),
  ticket: 1537,
  system: "chat",
  words: "An empty name is refused.",
  sources: [],
  state: "accepted",
  proof: { none: "The acceptance line TH-27.1 checks it." },
};

export const uiRule: Extract<Row, { readonly kind: "rule" }> = {
  kind: "rule",
  id: id("R-01"),
  ticket: 1523,
  system: "shared",
  words: "A screen uses the parts of packages/ui.",
  sources,
  proof: { none: "A reviewer checks it." },
};

const renameJourney: Row = {
  kind: "journey",
  id: id("JO-01"),
  ticket: 1537,
  system: "chat",
  words: "A person starts a thread, renames it, and continues on a second Harness.",
  sources: [],
  features: [id("TH-27")],
  proof: "scenario",
};

export const rows: ReadonlyArray<Row> = [
  renameFeature,
  renameLine,
  pinFeature,
  triggerFeature,
  triggerLine,
  nameDecision,
  editItem,
  labelItem,
  emptyNameAssumption,
  uiRule,
  renameJourney,
];

export const rowsWith = (...replacements: ReadonlyArray<Row>) =>
  rows.map((row) => replacements.find(({ id }) => id === row.id) ?? row);

export const rowsWithout = (removed: Row) => rows.filter((row) => row.id !== removed.id);

export const chatSpecTemplate = `# Threads

<!-- decisions:features TH-27 -->
<!-- decisions:end -->

## Out of scope

<!-- decisions:out-of-scope TH-30 -->
<!-- decisions:end -->

## Journeys and rules

<!-- decisions:rows JO-01, R-01 -->
<!-- decisions:end -->
`;

export const workflowsSpecTemplate = `# Automation

<!-- decisions:features AU-03 -->
<!-- decisions:end -->
`;

export const chatSpecPath = "docs/spec/chat/threads.md";

export const printedSpecFiles = (index: RowIndex, specFiles: ReadonlyArray<SpecFile>) =>
  printSpecFiles(index, specFiles).map(({ spec, path, printed }) => ({ spec, path, text: printed }));

export const printChatSpec = (index: RowIndex, text: string) =>
  printedSpecFiles(index, [{ spec: "chat", path: chatSpecPath, text }])
    .map((file) => file.text)
    .join("");

const scenario = (rowId: string, step: boolean): ProofName => ({
  kind: "scenario",
  id: rowId,
  step,
  file: "rename-a-thread.scenario.mjs",
});

export const proofNames: ReadonlyArray<ProofName> = [
  scenario("TH-27", false),
  scenario("TH-27.1", true),
  scenario("AU-03", false),
  scenario("AU-03.1", true),
  scenario("JO-01", false),
  { kind: "module-test", id: "CM-12", step: false, file: "packages/engine/src/thread.test.ts" },
];

export const pictureAgrees: Extract<Result, { readonly kind: "picture-compare" }> = {
  kind: "picture-compare",
  row: id("LP-45"),
  agrees: true,
};

export const heldCommit = "0123456789abcdef0123456789abcdef01234567";

const runDate = "2026-12-21T10:00:00.000Z";

export const liveRunOn = (
  harness: "claude-code" | "codex" | "cursor",
  passed = true,
  commit = heldCommit,
) => ({
  kind: "live-run" as const,
  journey: id("JO-01"),
  harness,
  passed,
  commit,
  date: runDate,
  cliVersion: "1.0.0",
});

export const liveRuns: ReadonlyArray<Result> = [
  liveRunOn("claude-code"),
  liveRunOn("codex"),
  liveRunOn("cursor"),
];

export const rampRouterPass: Result = {
  kind: "live-run",
  journey: id("JO-01"),
  harness: "claude-code",
  passed: true,
  commit: heldCommit,
  date: runDate,
  cliVersion: "1.0.0",
  authentication: "ramp-router",
};

const mergeCommitOf = (pullRequest: number) => `merge-${pullRequest}`;

export const liveRunEvidence: LiveRunEvidence = {
  commitsHeldBy: new Map([[heldCommit, new Set([11, 13, 15].map(mergeCommitOf))]]),
  now: DateTime.makeUnsafe(runDate),
};

export const completeEvidence = (ofRows: ReadonlyArray<Row> = rows): Evidence => {
  const index = indexRows(ofRows);
  const closedTicket = (number: number, body: string, pullRequest: number): Ticket => ({
    number,
    open: false,
    body: printTicketBody(index, body),
    mergedPullRequests: [{ number: pullRequest, mergeCommit: mergeCommitOf(pullRequest) }],
  });
  return {
    index,
    specFiles: printedSpecFiles(index, [
      { spec: "chat", path: chatSpecPath, text: chatSpecTemplate },
      { spec: "workflows", path: "docs/spec/workflows/automation.md", text: workflowsSpecTemplate },
    ]),
    tickets: [
      closedTicket(10, "Build the rename.\n\nServes: TH-27, CM-12\n", 11),
      closedTicket(12, "Serves: AU-03\n", 13),
      closedTicket(14, "Serves: JO-01\n", 15),
    ],
    proofNames,
    results: [...liveRuns, pictureAgrees],
  };
};
