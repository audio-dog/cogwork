import {
  Cause,
  ConnectionId,
  type HandbackRecord,
  HarnessName,
  NeedIdentity,
  RunId,
  RunPlan,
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
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  HarnessPreflight,
  type RunPlanFacts,
  RunPlanRejection,
  RunPlanResolution,
  resolveRunPlan,
} from "./run-plan-resolution";
import { stackedFollowUpTemplate } from "./stacked-follow-up-template";
import { stackedImplementTemplate } from "./stacked-implement-template";
import { TriggerAdmission } from "./trigger-observation-admission";
import { TriggerEventPayload } from "./trigger-source";
import { publicationActionEntries } from "./workflow-actions-publication";

const encodePlan = Schema.encodeEffect(RunPlan);
const decodeAdmission = Schema.decodeEffect(TriggerAdmission);

const operation = Schema.decodeEffect(WorkflowOperation)({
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

const catalog = Schema.decodeEffect(WorkflowCatalog)({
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

const lineage = { root: "issue:cogwork:%2342", parent: null, hop: 0 };
const notionPlan = "https://www.notion.so/acme/Plan-418901189afa81488871fa3f216fdedf";

const issueAdmissionInput: typeof TriggerAdmission.Encoded = {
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

const harnessName = HarnessName.make("claude-code");
const passedHarness = {
  name: harnessName,
  projectedMembers: ["Tools", "Skills"],
  middleware: ["sandbox", "persistence"],
  sessionKind: "opaque-handle",
} as const;

const issueFacts = Effect.fn("RunPlanResolutionTest.issueFacts")(function* () {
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
    lineageArtifacts: [],
    claim: {
      by: "cogwork",
      claimedAtMillis: 6_000,
      operation: { workflow: "coding", operation: "implement" },
      lineage: admission.lineage,
    },
    handback: null,
    gitOperationInProgress: null,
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

const resolvedPlan = (facts: RunPlanFacts) =>
  RunPlanResolution.$match(resolveRunPlan(facts), {
    Accepted: ({ plan }) => plan,
    Rejected: ({ reason }) => assert.fail(`Run Plan rejected: ${reason._tag}`),
  });

const requestOnly = "Run Workflow Operation: Implement";

const issueWorkContext: (typeof RunPlan.Encoded)["workContext"] = {
  reference: { workItem: "issue:cogwork:%2342", url: "https://example.test/issues/42" },
  facts: {
    assignees: [],
    openBlockers: 0,
    claim: {
      by: "cogwork",
      claimedAtMillis: 6_000,
      operation: { workflow: "coding", operation: "implement" },
      lineage,
    },
    priority: "high",
  },
  prose: {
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
  resourceReferences: [{ system: "notion", id: "418901189afa81488871fa3f216fdedf", url: notionPlan }],
  observation: { generation: 7, observedAtMillis: 5_000 },
};

describe("resolveRunPlan", () => {
  it.effect("resolves an Issue item's Run Plan from its facts", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* encodePlan(resolvedPlan(yield* issueFacts())), {
        id: "run-1",
        operation: "implement",
        harness: { name: "claude-code", model: "opus", options: { effort: "high" }, profile: "full" },
        instructions: [{ kind: "rules", source: "rules/house.md", content: "House rules." }],
        operatingInstructions: {
          name: "implement-agent",
          path: "/instructions/implement-agent",
          resources: [
            { source: "TEST-VALUE.md", content: "The bar." },
            { source: "previous-result-issues", content: "The summary was empty." },
          ],
        },
        messages: [{ role: "user", content: requestOnly }],
        tools: ["issue-search", "pull-request"],
        skills: [{ identity: "skill:tdd", name: "tdd", source: "/skills/tdd/SKILL.md" }],
        mcp: [],
        subagents: [
          RunPlanSubagent.cases.Unavailable.make({
            identity: "agent:reviewer",
            name: "reviewer",
            source: "/agents/reviewer.md",
            reason: "the file could not be read",
          }),
        ],
        hooks: [],
        middleware: ["sandbox", "persistence"],
        structuredOutput: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            summary: { type: "string" },
            stuck: { type: "boolean" },
            answers: { type: "object", additionalProperties: false },
            inputs: {
              type: "object",
              properties: { pr_title: { type: "string" } },
              required: ["pr_title"],
              additionalProperties: false,
            },
          },
          required: ["summary", "stuck", "answers", "inputs"],
          additionalProperties: false,
        },
        connections: [],
        workContext: issueWorkContext,
        sandbox: {
          workspace: "/worktrees/42",
          policy: "full",
          commands: { allow: ["pnpm test*"], deny: ["gh pr merge*"] },
          connections: ["github"],
        },
        persistence: { sessionKind: "opaque-handle" },
        provenance: {
          resolution: [],
          stamps: [],
          projectedNames: [],
          projection: [
            { member: "Harness Adapter", disposition: "projected" },
            { member: "Instructions", disposition: "projected" },
            { member: "Messages", disposition: "projected" },
            { member: "Work Context", disposition: "projected" },
            { member: "Middleware", disposition: "projected" },
            { member: "Sandbox", disposition: "projected" },
            { member: "Structured Output", disposition: "projected" },
            { member: "Persistence", disposition: "projected" },
            { member: "Provenance", disposition: "projected" },
            { member: "Tools", disposition: "projected" },
            { member: "Skills", disposition: "projected" },
            {
              member: "Subagents",
              disposition: "not-projected",
              reason: "selected harness does not project Subagents",
            },
          ],
          observation: { generation: 7, observedAtMillis: 5_000 },
        },
      });
    }),
  );

  const handback: HandbackRecord = { by: "taylor", atMillis: 7_000, note: "  Use the smaller fix.  " };
  const granolaAdmission = decodeAdmission({
    ...issueAdmissionInput,
    event: {
      key: WorkItemRef.cases.GranolaNote.make({
        connection: ConnectionId.make("granola/person@example.com"),
        noteId: "note-1",
      }),
      revision: "r2",
      cause: Cause.cases.Unknown.make({}),
      atMillis: 5_000,
      entry: "granola.note-shared",
      workspace: null,
      payload: TriggerEventPayload.cases.GranolaNote.make({
        title: "Weekly sync",
        attendees: ["Taylor", "Ari"],
        calendarEvent: "Weekly sync · 09:00",
        summary: "Ship the smaller change.",
        transcript: "Taylor: Ship it.\nAri: Agreed.",
      }),
    },
  });
  const scheduleAdmission = decodeAdmission({
    ...issueAdmissionInput,
    event: {
      key: WorkItemRef.cases.ScheduleInstant.make({ workflow: "coding", instantMillis: 1_000 }),
      revision: "1000",
      cause: Cause.cases.Clock.make({}),
      atMillis: 1_000,
      entry: "schedule.daily",
      workspace: null,
    },
  });

  const engineFramedWorkContext = (workItem: string, body: string, observedAtMillis: number) => ({
    ...issueWorkContext,
    reference: { workItem, url: null },
    facts: { ...issueWorkContext.facts, priority: "medium" as const },
    prose: { body, comments: [] },
    resourceReferences: [],
    observation: { generation: 7, observedAtMillis },
  });

  it.effect.each([
    {
      name: "a Granola note",
      overrides: Effect.map(granolaAdmission, (admission) => ({ admission })),
      workContext: engineFramedWorkContext(
        "granola-note:granola%2Fperson%40example.com:note-1",
        [
          "# Weekly sync",
          "",
          "## Attendees",
          "Taylor\nAri",
          "",
          "## Calendar event",
          "Weekly sync · 09:00",
          "",
          "## Summary",
          "Ship the smaller change.",
          "",
          "## Transcript",
          "Taylor: Ship it.\nAri: Agreed.",
        ].join("\n"),
        5_000,
      ),
      message: requestOnly,
    },
    {
      name: "a schedule instant",
      overrides: Effect.map(scheduleAdmission, (admission) => ({ admission })),
      workContext: engineFramedWorkContext(
        "schedule:coding:1000",
        "Scheduled instant 1000 for Workflow coding.",
        1_000,
      ),
      message: requestOnly,
    },
    {
      name: "a handback with a note",
      overrides: Effect.succeed({ handback }),
      workContext: issueWorkContext,
      message: "Run Workflow Operation: Implement\n\nPerson's note: Use the smaller fix.",
    },
    {
      name: "a lineage with artifacts",
      overrides: Effect.succeed({
        lineageArtifacts: [
          {
            workspace: WorkspaceId.make("cogwork"),
            issue: WorkItemId.make("#99"),
            url: "https://example.test/issues/99",
          },
        ],
      }),
      workContext: {
        ...issueWorkContext,
        prose: {
          ...issueWorkContext.prose,
          body: [
            "Make it a pure module.",
            "",
            "## Artifacts this lineage created",
            '[{"workspace":"cogwork","issue":"#99","url":"https://example.test/issues/99"}]',
          ].join("\n"),
        },
      },
      message: requestOnly,
    },
  ])("frames the Work Context and message for $name", ({ overrides, workContext, message }) =>
    Effect.gen(function* () {
      const plan = yield* encodePlan(resolvedPlan({ ...(yield* issueFacts()), ...(yield* overrides) }));
      assert.deepStrictEqual(
        { workContext: plan.workContext, messages: plan.messages },
        {
          workContext,
          messages: [{ role: "user", content: message }],
        },
      );
    }),
  );

  it.effect("asks the agent to choose a Workspace when the item names none", () =>
    Effect.gen(function* () {
      const workspaceQuestion = Schema.decodeUnknownEffect(
        Schema.Struct({
          required: Schema.Array(Schema.String),
          properties: Schema.Struct({ workspace: Schema.Unknown }),
        }),
      );
      const facts = { ...(yield* issueFacts()), admission: yield* scheduleAdmission };
      assert.deepStrictEqual(yield* workspaceQuestion(resolvedPlan(facts).structuredOutput), {
        required: ["summary", "stuck", "answers", "inputs", "workspace"],
        properties: { workspace: { type: "string", enum: ["none", "cogwork", "other"] } },
      });
    }),
  );

  it.effect("lists no Tools and records every member unprojected when the Harness projects none", () =>
    Effect.gen(function* () {
      const plan = yield* encodePlan(
        resolvedPlan({
          ...(yield* issueFacts()),
          harness: HarnessPreflight.Passed({ ...passedHarness, projectedMembers: [] }),
        }),
      );
      assert.deepStrictEqual(
        {
          tools: plan.tools,
          unprojected: plan.provenance.projection.filter(
            ({ disposition }) => disposition === "not-projected",
          ),
        },
        {
          tools: [],
          unprojected: [
            {
              member: "Tools",
              disposition: "not-projected" as const,
              reason: "selected harness does not project Tools",
            },
            {
              member: "Skills",
              disposition: "not-projected" as const,
              reason: "selected harness does not project Skills",
            },
            {
              member: "Subagents",
              disposition: "not-projected" as const,
              reason: "selected harness does not project Subagents",
            },
          ],
        },
      );
    }),
  );

  it.effect.each([
    {
      name: "a writable Run in a Workspace with worktree setup",
      profile: "full" as const,
      worktreeSetup: ["pnpm install"],
      tools: ["issue-search", "pull-request", "worktree-setup"],
    },
    {
      name: "a read-only Run",
      profile: "read-only" as const,
      worktreeSetup: ["pnpm install"],
      tools: ["issue-search", "pull-request"],
    },
    {
      name: "a Workspace with no worktree setup",
      profile: "full" as const,
      worktreeSetup: [],
      tools: ["issue-search", "pull-request"],
    },
  ])("lists $tools for $name", ({ profile, worktreeSetup, tools }) =>
    Effect.gen(function* () {
      const facts = yield* issueFacts();
      const plan = resolvedPlan({
        ...facts,
        operation: { ...facts.operation, permissionProfile: profile },
        worktreeSetup,
      });
      assert.deepStrictEqual(plan.tools, tools);
    }),
  );

  it.effect.each([
    { name: "stacked implement", template: stackedImplementTemplate("github") },
    { name: "stacked follow-up", template: stackedFollowUpTemplate("github") },
  ])("lists the stack Tools in a Run Plan of the $name template", ({ template }) =>
    Effect.gen(function* () {
      const facts = yield* issueFacts();
      const [stackedOperation] = template.document.operations;
      if (stackedOperation === undefined) return assert.fail("the template has no Operation");
      const plan = resolvedPlan({
        ...facts,
        operation: stackedOperation,
        catalog: { ...facts.catalog, entries: publicationActionEntries.map(({ row }) => row) },
      });
      assert.deepStrictEqual(plan.tools, ["publish-pull-request", "stack-state"]);
    }),
  );

  it.effect(
    "rejects the Run Plan when the Operation publishes its pull request on a Harness with no Tools",
    () =>
      Effect.gen(function* () {
        const facts = yield* issueFacts();
        const publishEntry = WorkflowCatalogKey.make("github.agent-publishes-pull-request");
        const publishing = {
          ...facts,
          operation: {
            ...facts.operation,
            transitions: [{ when: [], actions: [{ entry: publishEntry, parameters: [] }], handOff: null }],
          },
          catalog: {
            ...facts.catalog,
            entries: facts.catalog.entries.slice(0, 1).map((entry) => ({ ...entry, key: publishEntry })),
          },
          harness: HarnessPreflight.Passed({ ...passedHarness, projectedMembers: [] }),
        } satisfies RunPlanFacts;

        assert.deepStrictEqual(
          resolveRunPlan(publishing),
          RunPlanResolution.Rejected({
            reason: RunPlanRejection.ToolsUnprojected({ harness: harnessName, tool: "publish-pull-request" }),
          }),
        );
      }),
  );

  const githubNeed = NeedIdentity.make("connection:github");

  it.effect.each([
    {
      name: "no Harness is selected",
      harness: HarnessPreflight.Unselected(),
      reason: RunPlanRejection.NoHarness(),
    },
    {
      name: "a required need is not ready",
      harness: HarnessPreflight.NeedMissing({ need: githubNeed }),
      reason: RunPlanRejection.MissingNeed({ need: githubNeed }),
    },
    {
      name: "Harness preflight fails",
      harness: HarnessPreflight.Failed({ name: harnessName, message: "Harness signed out" }),
      reason: RunPlanRejection.PreflightFailed({ harness: harnessName, message: "Harness signed out" }),
    },
  ])("rejects the Run Plan when $name", ({ harness, reason }) =>
    Effect.gen(function* () {
      assert.deepStrictEqual(
        resolveRunPlan({ ...(yield* issueFacts()), harness }),
        RunPlanResolution.Rejected({ reason }),
      );
    }),
  );
});
