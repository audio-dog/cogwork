import {
  type AgUiEvent,
  BranchName,
  IssueTrackerType,
  keyOf,
  ParkReason,
  WorkflowDocument,
  WorkflowWorkspaceSelection,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { GitError } from "./git";
import { HarnessError, HarnessPreflightInput } from "./harness";
import type { RegisteredWorkspace } from "./projector";
import { emptyRegistry } from "./projector";
import { RunLedger } from "./run-ledger";
import { emptyService as emptySourceControl, SourceControlProvider } from "./source-control";
import type { TriggerAdmission } from "./trigger-observation-admission";
import type { WorkflowsService } from "./workflow";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { admission } from "./workflow-run-admissions-fixtures";
import {
  decodeEntry,
  decodeWorkItem,
  document,
  harnessName,
  operation,
  reviewWorkspace,
  siblingWorkflow,
  workflow,
  workflowRecord,
  workflowService,
  workflowServiceWith,
} from "./workflow-run-documents-fixtures";
import {
  type HarnessBehavior,
  previousResultIssues,
  requirements,
  runSessions,
  testProgram,
} from "./workflow-run-fixtures";
import { PullRequestReadiness, WorktreeManager } from "./worktree";

const mismatchedResult = { summary: "Done", stuck: false, answers: { done: "maybe" } };
const acceptedResult = {
  summary: "Done",
  stuck: false,
  answers: { done: "yes" },
  inputs: { notification: "Done" },
};
const workRequest = "Run Workflow Operation: Summarize";
const launchFailure = (retryable: boolean) =>
  new HarnessError({ reason: "launch", retryable, message: "agent --list-models timed out" });
const launchPreflight =
  (retryable: boolean): HarnessBehavior["preflight"] =>
  (input) =>
    HarnessPreflightInput.$is("Static")(input) ? Effect.void : Effect.fail(launchFailure(retryable));

const secondCheckoutTimesOut = Layer.unwrap(
  Effect.map(Ref.make(0), (checkouts) =>
    Layer.mock(WorktreeManager, {
      ensure: () =>
        Effect.flatMap(
          Ref.getAndUpdate(checkouts, (count) => count + 1),
          (count) =>
            count === 1
              ? Effect.fail(
                  new GitError({
                    command: "git fetch origin",
                    message: "git fetch origin timed out",
                    reason: "timeout",
                    retryable: true,
                  }),
                )
              : Effect.succeed({
                  branch: BranchName.make("workflow"),
                  path: "/worktrees/workflow",
                  created: false,
                  shared: false,
                  operationInProgress: null,
                }),
        ),
    }),
  ),
);

const executeRepeatedly = Effect.fn("WorkflowRunTest.executeRepeatedly")(function* (
  behavior: HarnessBehavior,
  runs: number,
) {
  const { runner, coordination } = yield* testProgram([], behavior);
  const outcomes = yield* Effect.forEach(Array.from({ length: runs }), () => runner.execute(admission), {
    concurrency: 1,
  });
  return {
    outcomes,
    attempts: (yield* Ref.get(coordination.attempts)).length,
    parks: (yield* Ref.get(coordination.parks)).map(({ reason }) => reason._tag),
  };
});
const resendRequest = (agentText: string) =>
  `${agentText}\n\nDo no other work unless an issue above needs it.`;

const declinesEmptyPullRequest = () => {
  const workspace = {
    source: "control-store:workspace",
    repository: "owner/repo",
    contributions: [],
    config: WorkspaceConfig.make({
      id: WorkspaceId.make("github"),
      displayName: "github",
      checkoutPath: "/repos/github",
      issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
      linearHistory: false,
      worktrees: { setup: "not-needed" },
    }),
  } satisfies RegisteredWorkspace;
  const issue = decodeWorkItem("#820");
  const issueEntry = decodeEntry("github.issue-label");
  const openEntry = decodeEntry("github.open-pull-request");
  const reason = "head 820 is not ahead of origin/main";
  const issueAdmission = {
    ...admission,
    event: {
      ...admission.event,
      key: WorkItemRef.cases.Issue.make({ workspace: workspace.config.id, id: issue }),
      entry: issueEntry,
      workspace: workspace.config.id,
    },
    subscription: {
      ...admission.subscription,
      entry: issueEntry,
      workspaces: [workspace.config.id],
    },
  } satisfies TriggerAdmission;
  const pullRequestDocument = WorkflowDocument.make({
    ...document,
    workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [workspace.config.id] }),
    triggers: [{ ...document.triggers[0], entry: issueEntry, parameters: [] }],
    operations: [
      {
        ...document.operations[0],
        permissionProfile: "full",
        questions: [],
        transitions: [
          {
            when: [],
            actions: [{ entry: openEntry, parameters: [] }],
            handOff: null,
          },
        ],
      },
    ],
  });
  const sourceService = {
    ...emptySourceControl,
    resolvePullRequest: () => Effect.succeed(null),
    openWorkflowPullRequest: () => Effect.die("must not open"),
  };
  const worktreeService = {
    ensure: () =>
      Effect.succeed({
        branch: BranchName.make("820"),
        path: "/worktrees/820",
        created: true as const,
        shared: false as const,
        operationInProgress: null,
      }),
    pullRequestReadiness: () => Effect.succeed(PullRequestReadiness.Declined({ reason })),
  };
  const service = {
    ...workflowService,
    list: Effect.succeed({
      workflows: [{ ...workflowRecord, publishedCopy: pullRequestDocument }],
      unreadable: [],
    }),
    get: () => Effect.succeed({ ...workflowRecord, publishedCopy: pullRequestDocument }),
    catalog: Effect.succeed({
      catalog: {
        entries: [
          {
            key: issueEntry,
            name: "Issue has label",
            kind: "trigger",
            system: "github",
            connection: "github",
            requires: [],
            parameters: [],
            itemKind: "issue",
            actsOn: [],
            requiresWorkspace: true,
            workspaceSource: null,
            permissionProfile: "read-only",
            agentInputs: [],
            emits: [],
          },
          {
            key: openEntry,
            name: "Open a pull request",
            kind: "action",
            system: "github",
            connection: "github",
            requires: [],
            parameters: [],
            itemKind: null,
            actsOn: ["issue"],
            requiresWorkspace: true,
            workspaceSource: "item-else-agent",
            permissionProfile: "full",
            agentInputs: ["pr_title", "pr_body"],
            emits: [],
          },
        ],
        instructionPackages: [],
        harnesses: [],
      },
      machine: {
        workspaces: [
          {
            id: workspace.config.id,
            binds: ["github"],
            worktreeSetupDeclared: true,
          },
        ],
        connections: [],
        harnesses: [{ name: harnessName, available: true }],
        defaultHarness: harnessName,
        readyNeeds: [],
      },
    }),
  } satisfies WorkflowsService;

  const testLayer = Layer.mergeAll(
    requirements,
    Layer.succeed(SourceControlProvider, sourceService),
    Layer.mock(WorktreeManager, worktreeService),
  );

  const result = {
    summary: "Open it",
    stuck: false,
    answers: {},
    inputs: { pr_title: "Open output actions", pr_body: "Closes #820" },
  };
  const personText = `The engine did not open the pull request: ${reason}.`;
  const agentText = `The engine did not open a pull request from your previous result: ${reason}. Correct the branch before you return the result.`;

  return Effect.gen(function* () {
    const { runner, coordination } = yield* testProgram(
      [result, result, result],
      { registry: { ...emptyRegistry, workspaces: [workspace] } },
      service,
    );

    assert.strictEqual(yield* runner.execute(issueAdmission), "retry");
    assert.strictEqual(yield* runner.execute(issueAdmission), "retry");
    assert.strictEqual(yield* runner.execute(issueAdmission), "completed");
    const ledger = yield* RunLedger;
    const runs = yield* ledger.listRuns(10);
    const attempts = yield* Ref.get(coordination.attempts);
    assert.deepStrictEqual(
      {
        statuses: runs.map(({ status }) => status).toSorted(),
        reasons: attempts.map(({ reason }) => reason),
        park: (yield* Ref.get(coordination.parks)).at(-1)?.reason,
        nextRunIssues: yield* previousResultIssues(),
      },
      {
        statuses: ["declined", "declined", "exhausted"],
        reasons: [personText, personText, personText],
        park: ParkReason.cases.Exhausted.make({ reason: personText }),
        nextRunIssues: [agentText, agentText],
      },
    );
    assert.isNull(yield* (yield* WorkflowActionPlanStore).pending(keyOf(issueAdmission.event.key), workflow));
  }).pipe(Effect.provide(testLayer), Effect.scoped);
};

describe("WorkflowRun", () => {
  it.effect("declines an empty pull request before recording its action plan", declinesEmptyPullRequest);

  const refusedResults = [
    {
      name: "a result that does not match the schema",
      results: Array.from({ length: 3 }, () => ({
        summary: "Done",
        stuck: false,
        answers: { done: "maybe" },
        "x\n- y": 1,
      })),
      behavior: {},
      agentText: [
        "Your previous result did not match the result schema. Correct each issue below, then return the complete result again.",
        '- ["x\\n- y"]: Expected no excess property',
        '- answers.done: Expected "yes"',
        "- inputs: Missing key",
      ].join("\n"),
      personText:
        'The agent\'s result did not match the Operation\'s result schema (["x\\n- y"]: Expected no excess property; answers.done: Expected "yes"; inputs: Missing key).',
      resumesSession: true,
    },
    {
      name: "a result the action plan refuses",
      results: Array.from({ length: 3 }, () => ({
        summary: "No message",
        stuck: false,
        answers: { done: "yes" },
        inputs: { notification: "   " },
      })),
      behavior: {},
      agentText:
        "The engine could not build an action plan from your previous result: Action cogwork.notify needs non-empty input notification. Change the result so that the engine can act on it.",
      personText:
        "The engine could not act on the agent's result: Action cogwork.notify needs non-empty input notification.",
      resumesSession: false,
    },
    {
      name: "a Harness stream that fails",
      results: [],
      behavior: {
        run: () =>
          Stream.fail(
            new HarnessError({ reason: "turn", retryable: true, message: "The model connection closed" }),
          ),
      },
      agentText:
        "Your previous Run stopped before it returned a result. Return the result before the Run ends.",
      personText: "The Harness stopped before the agent returned a result: The model connection closed.",
      resumesSession: false,
    },
  ] satisfies ReadonlyArray<{
    readonly name: string;
    readonly results: ReadonlyArray<unknown>;
    readonly behavior: HarnessBehavior;
    readonly agentText: string;
    readonly personText: string;
    readonly resumesSession: boolean;
  }>;

  it.effect("declines a retryable launch failure before any Harness event without a failed attempt", () =>
    Effect.gen(function* () {
      const retryableBeforeWork = yield* executeRepeatedly({ preflight: launchPreflight(true) }, 4);
      const runs = yield* (yield* RunLedger).listRuns(10);

      assert.deepStrictEqual(
        {
          retryableBeforeWork,
          statuses: runs.map(({ status }) => status),
          usages: runs.map(({ usage }) => usage),
        },
        {
          retryableBeforeWork: {
            outcomes: ["waiting", "waiting", "waiting", "waiting"],
            attempts: 0,
            parks: [],
          },
          statuses: ["declined", "declined", "declined", "declined"],
          usages: Array.from({ length: 4 }, () => ({ totalTokens: 0 })),
        },
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect(
    "counts a launch failure that is not retryable or follows a Harness event as a failed attempt",
    () =>
      Effect.gen(function* () {
        const exhausted = { outcomes: ["retry", "retry", "completed"], attempts: 3, parks: ["Exhausted"] };
        const notRetryable = yield* executeRepeatedly({ preflight: launchPreflight(false) }, 3);
        const afterWork = yield* executeRepeatedly(
          {
            run: () =>
              Stream.concat(
                Stream.make({ type: "RUN_STARTED" } satisfies AgUiEvent),
                Stream.fail(launchFailure(true)),
              ),
          },
          3,
        );

        assert.deepStrictEqual(
          { notRetryable, afterWork },
          { notRetryable: exhausted, afterWork: exhausted },
        );
      }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  refusedResults.map(({ name, results, behavior, agentText, personText, resumesSession }) =>
    it.effect(`parks the item after three refusals of ${name}`, () =>
      Effect.gen(function* () {
        const { runner, coordination } = yield* testProgram(results, behavior);
        const outcomes = [
          yield* runner.execute(admission),
          yield* runner.execute(admission),
          yield* runner.execute(admission),
        ];
        const nextRequest = resumesSession ? resendRequest(agentText) : workRequest;

        assert.deepStrictEqual(
          {
            outcomes,
            attempts: (yield* Ref.get(coordination.attempts)).map(({ reason }) => reason),
            park: (yield* Ref.get(coordination.parks)).at(-1)?.reason,
            processed: yield* coordination.processed,
            nextRunIssues: yield* previousResultIssues(),
            runs: yield* runSessions(),
          },
          {
            outcomes: ["retry", "retry", "completed"],
            attempts: [personText, personText, personText],
            park: ParkReason.cases.Exhausted.make({ reason: personText }),
            processed: null,
            nextRunIssues: [agentText, agentText],
            runs: {
              sessions: resumesSession ? 1 : 3,
              requests: [workRequest, nextRequest, nextRequest].sort(),
            },
          },
        );
      }).pipe(Effect.provide(requirements), Effect.scoped),
    ),
  );

  it.effect("mints a Session after a schema refusal when the Harness stored no resume handle", () =>
    Effect.gen(function* () {
      const { runner } = yield* testProgram([mismatchedResult, acceptedResult], {
        sessionKind: "opaque-handle",
      });
      yield* runner.execute(admission);
      yield* runner.execute(admission);

      assert.deepStrictEqual(
        { issues: yield* previousResultIssues(), runs: yield* runSessions() },
        {
          issues: [
            [
              "Your previous result did not match the result schema. Correct each issue below, then return the complete result again.",
              '- answers.done: Expected "yes"',
              "- inputs: Missing key",
            ].join("\n"),
          ],
          runs: { sessions: 2, requests: [workRequest, workRequest] },
        },
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("starts a new Session after the attempt that took a schema refusal fails at checkout", () =>
    Effect.gen(function* () {
      const checkoutAdmission = {
        ...admission,
        event: { ...admission.event, workspace: reviewWorkspace.config.id },
      } satisfies TriggerAdmission;
      const { runner } = yield* testProgram(
        [mismatchedResult, acceptedResult],
        { registry: { ...emptyRegistry, workspaces: [reviewWorkspace] } },
        workflowServiceWith(
          WorkflowDocument.make({
            ...document,
            operations: document.operations.map((candidate) => ({ ...candidate, permissionProfile: "full" })),
          }),
        ),
      );

      const outcomes = yield* Effect.forEach([1, 2, 3], () => runner.execute(checkoutAdmission), {
        concurrency: 1,
      });

      assert.deepStrictEqual(
        { outcomes, runs: yield* runSessions() },
        {
          outcomes: ["retry", "retry", "completed"],
          runs: { sessions: 2, requests: [workRequest, workRequest] },
        },
      );
    }).pipe(Effect.provide(Layer.merge(requirements, secondCheckoutTimesOut)), Effect.scoped),
  );

  it.effect("parks a stuck result without blocking a sibling Workflow", () =>
    Effect.gen(function* () {
      const siblingAdmission = {
        ...admission,
        subscription: { ...admission.subscription, workflow: siblingWorkflow },
      } satisfies TriggerAdmission;
      const { runner, coordination, observationStore } = yield* testProgram([
        {
          summary: "Needs a decision",
          stuck: true,
          answers: { done: "yes" },
          inputs: { notification: "Needs a decision" },
        },
      ]);
      yield* observationStore.putAll([admission, siblingAdmission]);
      yield* runner.execute(admission);

      assert.lengthOf(yield* Ref.get(coordination.attempts), 1);
      assert.strictEqual((yield* Ref.get(coordination.parks)).at(-1)?.reason._tag, "Stuck");
      assert.isNull(yield* coordination.processed);
      assert.strictEqual(
        (yield* coordination.service.read(admission.event.key)).gate({ workflow: siblingWorkflow, operation })
          ._tag,
        "Open",
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
