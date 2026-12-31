import {
  Cause,
  HarnessName,
  RunId,
  RunPlanContributionMember,
  RunPlanSubagent,
  WorkflowCatalog,
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowOperation,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  HarnessPreflight,
  type RunPlanFacts,
  RunPlanResolution,
  resolveRunPlan,
} from "./run-plan-resolution";
import { TriggerAdmission } from "./triggers/trigger-observation-admission";

export const decodeAdmission = Schema.decodeEffect(TriggerAdmission);

export const operation = Schema.decodeEffect(WorkflowOperation)({
  id: "implement",
  name: "Implement",
  instructionPackage: "implement-agent",
  instruction: "Build it.",
  permissionProfile: "full",
  commands: { allow: ["pnpm test*"], deny: ["gh pr merge*"] },
  connections: ["github"],
  requires: [],
  model: { harness: "claude-code", model: "opus", options: [{ id: "effort", value: "high" }] },
  forEach: null,
  questions: [],
  transitions: [
    {
      when: [],
      actions: [
        { entry: "github.open-pull-request", parameters: [] },
        { entry: "github.create-issue", parameters: [] },
        { entry: "github.comment-on-named-pull-request", parameters: [] },
      ],
      handOff: null,
    },
  ],
  hints: [],
});

export const catalog = Schema.decodeEffect(WorkflowCatalog)({
  entries: [
    {
      key: "github.open-pull-request",
      name: "Open a pull request",
      kind: "action",
      system: "github",
      connection: null,
      requires: [],
      parameters: [],
      itemKind: null,
      actsOn: ["*"],
      requiresWorkspace: true,
      workspaceSource: "item-else-agent",
      permissionProfile: "full",
      agentInputs: ["pr_title"],
      emits: [],
    },
    {
      key: "github.create-issue",
      name: "Create an issue",
      kind: "action",
      system: "github",
      connection: null,
      requires: [],
      parameters: [],
      itemKind: null,
      actsOn: ["*"],
      requiresWorkspace: true,
      workspaceSource: "item-else-agent",
      permissionProfile: "full",
      agentInputs: [],
      emits: [],
    },
    {
      key: "github.comment-on-named-pull-request",
      name: "Comment on a named pull request",
      kind: "action",
      system: "github",
      connection: null,
      requires: [],
      parameters: [],
      itemKind: null,
      actsOn: ["*"],
      requiresWorkspace: true,
      workspaceSource: "item-else-agent",
      permissionProfile: "full",
      agentInputs: [],
      emits: [],
    },
  ],
  instructionPackages: [],
  harnesses: [],
});

export const lineage = { root: "issue:cogwork:%2342", parent: null, hop: 0 };
export const notionPlan = "https://www.notion.so/acme/Plan-418901189afa81488871fa3f216fdedf";

export const issueAdmissionInput: typeof TriggerAdmission.Encoded = {
  event: {
    key: WorkItemRef.cases.Issue.make({ workspace: WorkspaceId.make("cogwork"), id: WorkItemId.make("#42") }),
    revision: "r1",
    cause: Cause.cases.Unknown.make({}),
    atMillis: 5_000,
    entry: "github.issue-labeled",
    workspace: "cogwork",
    priority: "high",
    subject: { title: "Extract Run Plan resolution", url: "https://example.test/issues/42" },
    workContext: {
      body: "Make it a pure module.",
      comments: [
        {
          author: "Taylor",
          authorAssociation: "OWNER",
          body: `Keep it small, per ${notionPlan}.`,
          createdAtMillis: 4_000,
        },
      ],
    },
  },
  subscription: {
    workflow: "coding",
    trigger: "labeled",
    operation: "implement",
    entry: "github.issue-labeled",
    parameters: [],
    workspaces: [],
    catchUp: null,
  },
  lineage,
};

export const harnessName = HarnessName.make("claude-code");
export const passedHarness = {
  name: harnessName,
  projectedMembers: ["Tools", "Skills"],
  middleware: ["sandbox", "persistence"],
  sessionKind: "opaque-handle",
} as const;

export const issueFacts = Effect.fn("RunPlanResolutionTest.issueFacts")(function* () {
  const admission = yield* decodeAdmission(issueAdmissionInput);
  return {
    id: RunId.make("run-1"),
    admission,
    workflow: { id: WorkflowId.make("coding"), publishedRevision: 7 },
    operation: yield* operation,
    catalog: yield* catalog,
    outputWorkspaces: [WorkspaceId.make("cogwork"), WorkspaceId.make("other")],
    harness: HarnessPreflight.Passed(passedHarness),
    workspaceCheckout: "/worktrees/42",
    push: { owner: "engine", workspaceBaseBranch: "develop" },
    worktreeSetup: [],
    instructions: {
      layers: [{ kind: "rules", source: "rules/house.md", content: "House rules." }],
      operatingInstructionsName: "implement-agent",
      operatingInstructionsPath: "/instructions/implement-agent",
      operatingInstructionResources: [{ source: "TEST-VALUE.md", content: "The bar." }],
      sources: [],
    },
    previousResultIssues: "The summary was empty.",
    resendRequest: null,
    continueRequest: null,
    lineageArtifacts: [],
    claim: {
      by: "cogwork",
      claimedAtMillis: 6_000,
      operation: { workflow: "coding", operation: "implement" },
      lineage: admission.lineage,
    },
    handback: null,
    gitOperationInProgress: null,
    sharesWorktree: false,
    skills: [
      RunPlanContributionMember.make({ identity: "skill:tdd", name: "tdd", source: "/skills/tdd/SKILL.md" }),
    ],
    mcp: { servers: [], resolution: [] },
    subagents: [
      RunPlanSubagent.cases.Unavailable.make({
        identity: "agent:reviewer",
        name: "reviewer",
        source: "/agents/reviewer.md",
        reason: "the file could not be read",
      }),
    ],
  } satisfies RunPlanFacts;
});

export const publishEntry = WorkflowCatalogKey.make("github.agent-publishes-pull-request");

export const publishingTransitions = [
  { when: [], actions: [{ entry: publishEntry, parameters: [] }], handOff: null },
];

export const publishingCatalog = (from: WorkflowCatalog) => ({
  ...from,
  entries: from.entries.slice(0, 1).map((entry) => ({ ...entry, key: publishEntry })),
});

export const resolvedPlan = (facts: RunPlanFacts) =>
  RunPlanResolution.$match(resolveRunPlan(facts), {
    Accepted: ({ plan }) => plan,
    Rejected: ({ reason }) => assert.fail(`Run Plan rejected: ${reason._tag}`),
  });
