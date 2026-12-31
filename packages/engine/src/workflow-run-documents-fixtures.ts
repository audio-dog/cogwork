import {
  HarnessName,
  IssueTrackerType,
  localOwnerId,
  RunId,
  SessionId,
  SourceControlType,
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowId,
  WorkflowNodeId,
  type WorkflowRecord,
  WorkflowWorkspaceSelection,
  WorkItemId,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type { RegisteredWorkspace } from "./projector";
import { clockEntries } from "./triggers/clock-source";
import type { WorkflowsService } from "./workflow";

export const decodeNode = (id: string) => WorkflowNodeId.make(id);
export const decodeEntry = (key: string) => WorkflowCatalogKey.make(key);
export const decodeRun = (id: string) => RunId.make(id);
export const decodeSession = (id: string) => SessionId.make(id);
export const decodeWorkItem = (id: string) => WorkItemId.make(id);
export const decodeWorkspace = (id: string) => WorkspaceId.make(id);
export const githubSourceControlType = SourceControlType.make("github");
export const workflow = WorkflowId.make("daily-summary");
export const siblingWorkflow = WorkflowId.make("sibling-summary");
export const trigger = decodeNode("schedule");
export const siblingTrigger = decodeNode("schedule-sibling");
export const operation = decodeNode("summarize");
export const harnessName = HarnessName.make("scripted");
export const notifyEntry = decodeEntry("cogwork.notify");
export const waitForApprovalEntry = decodeEntry("cogwork.wait-for-approval");
export const handToMeEntry = decodeEntry("cogwork.hand-to-me");
export const scheduleEntry = decodeEntry("schedule.daily");
export const decodeDecisionValue = Schema.decodeUnknownEffect(
  Schema.Struct({
    object: Schema.Record(Schema.String, Schema.Unknown),
    raw: Schema.String,
  }),
);

export const document = WorkflowDocument.make({
  name: "Daily summary",
  workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [] }),
  triggers: [trigger, siblingTrigger].map((id) => ({
    id,
    entry: scheduleEntry,
    parameters: [],
    start: operation,
  })),
  operations: [
    {
      id: operation,
      name: "Summarize",
      instructionPackage: "implement-agent",
      instruction: "Summarize the day.",
      permissionProfile: "read-only",
      commands: { allow: [], deny: [] },
      connections: [],
      requires: [],
      model: { harness: harnessName, model: null, options: [] },
      forEach: null,
      questions: [
        { id: decodeNode("done"), text: "Done?", choices: [{ id: decodeNode("yes"), name: "Yes" }] },
      ],
      transitions: [
        {
          when: [{ question: decodeNode("done"), choice: decodeNode("yes") }],
          actions: [{ entry: notifyEntry, parameters: [] }],
          handOff: null,
        },
      ],
      hints: [],
    },
  ],
});

export const workflowRecord: WorkflowRecord = {
  id: workflow,
  principal: localOwnerId,
  workingCopy: document,
  workingRevision: 1,
  publishedCopy: document,
  publishedRevision: 1,
  enabled: true,
  diagnostics: [],
  readiness: [],
};

export const workflowService: WorkflowsService = {
  create: () => Effect.die("unused"),
  edit: () => Effect.die("unused"),
  publish: () => Effect.die("unused"),
  switch: () => Effect.die("unused"),
  delete: () => Effect.die("unused"),
  list: Effect.succeed({ workflows: [workflowRecord], unreadable: [] }),
  get: () => Effect.succeed({ ...workflowRecord }),
  validate: () => Effect.succeed([]),
  catalog: Effect.succeed({
    catalog: {
      entries: [
        ...clockEntries,
        {
          key: notifyEntry,
          name: "Notify me",
          kind: "action",
          system: null,
          connection: null,
          requires: [],
          parameters: [],
          itemKind: null,
          actsOn: ["*"],
          requiresWorkspace: false,
          workspaceSource: null,
          permissionProfile: "read-only",
          agentInputs: ["notification"],
          emits: [],
        },
        {
          key: handToMeEntry,
          name: "Hand to me",
          kind: "action",
          system: null,
          connection: null,
          requires: [],
          parameters: [],
          itemKind: null,
          actsOn: ["*"],
          requiresWorkspace: false,
          workspaceSource: null,
          permissionProfile: "read-only",
          agentInputs: ["hand_off"],
          emits: [],
        },
      ],
      instructionPackages: [],
      harnesses: [],
    },
    machine: {
      workspaces: [],
      connections: [],
      harnesses: [{ name: harnessName, available: true }],
      defaultHarness: harnessName,
      readyNeeds: [],
    },
  }),
  templates: Effect.succeed([]),
  listOptions: () => Effect.succeed([]),
};

export const waitForApprovalCatalogEntry = {
  key: waitForApprovalEntry,
  name: "Wait for my approval",
  kind: "action" as const,
  system: null,
  connection: null,
  requires: [],
  parameters: [],
  itemKind: null,
  actsOn: ["*"],
  requiresWorkspace: false,
  workspaceSource: null,
  permissionProfile: "read-only" as const,
  agentInputs: ["approval_request"],
  emits: [],
};

export const reviewWorkspace: RegisteredWorkspace = {
  source: "test",
  repository: "owner/repo",
  contributions: [],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("repo"),
    displayName: "repo",
    checkoutPath: "/repo",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
    worktrees: { setup: "not-needed" },
  }),
};

const postReviewEntry = decodeEntry("github.post-review");

export const reviewDocument = WorkflowDocument.make({
  ...document,
  workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
  operations: document.operations.map((candidate) => ({
    ...candidate,
    transitions: candidate.transitions.map((transition) => ({
      ...transition,
      actions: [
        { entry: postReviewEntry, parameters: [{ id: "event", value: "comment" }] },
        { entry: waitForApprovalEntry, parameters: [] },
      ],
    })),
  })),
});

export const postReviewCatalogEntry = {
  key: postReviewEntry,
  name: "Post a review",
  kind: "action" as const,
  system: "github",
  connection: "github",
  requires: [],
  parameters: [{ id: "event", required: true, source: "fixed" as const, values: ["comment"] }],
  itemKind: null,
  actsOn: ["*"],
  requiresWorkspace: true,
  workspaceSource: "agent",
  permissionProfile: "read-only" as const,
  agentInputs: ["pull_request", "review_body", "review_comments"],
  emits: [],
} satisfies WorkflowCatalogEntry;

export const reviewOutput = {
  summary: "Review ready",
  stuck: false,
  answers: { done: "yes" },
  workspace: reviewWorkspace.config.id,
  inputs: {
    pull_request: "#826",
    review_body: "Looks good.",
    review_comments: [],
    approval_request: "Post this review?",
  },
};

export const workflowServiceFor = (
  publishedCopy: WorkflowDocument,
  entries: ReadonlyArray<WorkflowCatalogEntry> = [],
): WorkflowsService => ({
  ...workflowService,
  get: () => Effect.succeed({ ...workflowRecord, workingCopy: publishedCopy, publishedCopy }),
  catalog: workflowService.catalog.pipe(
    Effect.map((result) => ({
      ...result,
      catalog: { ...result.catalog, entries: [...result.catalog.entries, ...entries] },
    })),
  ),
});

export const documentWithTransition = (transition: {
  readonly when: ReadonlyArray<{ readonly question: WorkflowNodeId; readonly choice: WorkflowNodeId }>;
  readonly actions: ReadonlyArray<{
    readonly entry: WorkflowCatalogKey;
    readonly parameters: ReadonlyArray<never>;
  }>;
  readonly handOff: WorkflowNodeId | null;
}) => {
  const [summarize] = document.operations;
  if (summarize === undefined) return Effect.die("Missing test Operation");
  return Schema.decodeEffect(WorkflowDocument)({
    ...document,
    operations: [{ ...summarize, transitions: [transition] }],
  });
};

export const workflowServiceWith = (publishedCopy: WorkflowDocument): WorkflowsService => ({
  ...workflowService,
  list: Effect.succeed({
    workflows: [{ ...workflowRecord, workingCopy: publishedCopy, publishedCopy }],
    unreadable: [],
  }),
  get: () => Effect.succeed({ ...workflowRecord, workingCopy: publishedCopy, publishedCopy }),
});

export const documentWithProfile = (permissionProfile: "full" | "read-only") =>
  WorkflowDocument.make({
    ...document,
    operations: document.operations.map((candidate) => ({ ...candidate, permissionProfile })),
  });
