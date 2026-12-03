import {
  BranchName,
  IssueTrackerType,
  keyOf,
  type StackedOn,
  WorkflowActionArtifact,
  WorkflowCatalogKey,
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

import type { HarnessRequest } from "./harness";
import { IssueTrackerError } from "./issue-tracker";
import { issueTrackerWorkflowCatalogContribution } from "./issue-workflow-catalog";
import { emptyRegistry, type RegisteredWorkspace } from "./projector";
import { RunLedger } from "./run-ledger";
import {
  emptyService as emptySourceControl,
  type OpenPullRequest,
  type ResolvedPullRequest,
} from "./source-control";
import { admission } from "./workflow-run-admissions-fixtures";
import { decodeWorkItem, document, workflowServiceFor } from "./workflow-run-documents-fixtures";
import { previousResultIssues, requirements, resultEvent, testProgram } from "./workflow-run-fixtures";
import { PullRequestReadiness, WorktreeManager } from "./worktree";

const publishEntry = WorkflowCatalogKey.make("github.agent-publishes-pull-request");

const githubWorkspace = {
  source: "test",
  repository: "owner/repo",
  contributions: [],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("github"),
    displayName: "github",
    checkoutPath: "/repos/github",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
} satisfies RegisteredWorkspace;

const issue = WorkItemRef.cases.Issue.make({
  workspace: githubWorkspace.config.id,
  id: decodeWorkItem("#1445"),
});
const issueAdmission = {
  ...admission,
  event: { ...admission.event, key: issue, workspace: githubWorkspace.config.id },
};

const publishingDocument = WorkflowDocument.make({
  ...document,
  workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [githubWorkspace.config.id] }),
  operations: document.operations.map((candidate) => ({
    ...candidate,
    permissionProfile: "full" as const,
    transitions: candidate.transitions.map((transition) => ({
      ...transition,
      actions: [{ entry: publishEntry, parameters: [] }],
    })),
  })),
});

const output = { summary: "Published", stuck: false, answers: { done: "yes" }, inputs: {} };

const worktreeLayer = Layer.mock(WorktreeManager, {
  ensure: () =>
    Effect.succeed({
      branch: BranchName.make("1445"),
      path: "/worktrees/1445",
      created: true,
      operationInProgress: null,
    }),
  pullRequestReadiness: (_workspace, _item, branch = "") =>
    Effect.succeed(PullRequestReadiness.Ready({ headBranch: branch, baseBranch: "main" })),
  pushBranch: () => Effect.void,
});

const retryableReadFailure = new IssueTrackerError({
  reason: "unavailable",
  retryable: true,
  message: "GitHub did not answer",
});

const stackedOnBelow: StackedOn = { pullRequest: 1400, headBranch: BranchName.make("1400-below"), stack: 7 };

const inStack = (number: number, headBranch: string, stacked: boolean): OpenPullRequest => ({
  number,
  headBranch,
  baseBranch: "main",
  draft: false,
  author: "cogwork",
  closingIssueNumbers: [],
  sameRepositoryHead: true,
  stack: stacked ? { number: 7, position: 1, size: 2 } : null,
});

interface PublishingScenario {
  readonly stackedOn?: StackedOn;
  readonly existing?: ResolvedPullRequest;
  readonly agentPublishes?: boolean;
  readonly readFailsAfterRun?: boolean;
  readonly projectedMembers?: ReadonlyArray<"Tools">;
  readonly executions?: number;
}

const runPublishing = Effect.fn("test.runPublishing")(
  function* (publishedCopy: WorkflowDocument, scenario: PublishingScenario = {}) {
    const openPullRequests = yield* Ref.make<ReadonlyArray<ResolvedPullRequest>>(
      scenario.existing ? [scenario.existing] : [],
    );
    const writes = yield* Ref.make<ReadonlyArray<string>>([]);
    const stacked = yield* Ref.make<ReadonlyArray<number>>([]);
    const runEnded = yield* Ref.make(false);
    const recordWrite = (write: string) => Ref.update(writes, (current) => [...current, write]);
    const sourceControl = {
      ...emptySourceControl,
      resolvePullRequest: () =>
        Effect.flatMap(Ref.get(runEnded), (ended) =>
          ended && scenario.readFailsAfterRun
            ? Effect.fail(retryableReadFailure)
            : Effect.map(Ref.get(openPullRequests), (current) => current.at(0) ?? null),
        ),
      pullRequestState: () =>
        Effect.succeed({ state: "open" as const, headBranch: "1400-below", baseBranch: "main" }),
      stackPullRequest: (_selected, below, pullRequest) =>
        recordWrite(`stack ${pullRequest} on ${below}`).pipe(
          Effect.andThen(Ref.update(stacked, (current) => [...current, pullRequest])),
          Effect.as(7),
        ),
      openPullRequests: () =>
        Effect.all([Ref.get(openPullRequests), Ref.get(stacked)], { concurrency: 1 }).pipe(
          Effect.map(([current, stackedNumbers]) => [
            inStack(1400, "1400-below", true),
            ...current.map(({ number, headBranch }) =>
              inStack(number, headBranch, stackedNumbers.includes(number)),
            ),
          ]),
        ),
      openWorkflowPullRequest: (selected, input) =>
        recordWrite(`open ${input.headBranch} ${input.origin.writeKey}`).pipe(
          Effect.andThen(
            Ref.update(openPullRequests, (current) => [
              ...current,
              {
                number: 1500,
                url: "https://github.com/owner/repo/pull/1500",
                headBranch: input.headBranch,
                baseBranch: input.baseBranch,
              },
            ]),
          ),
          Effect.as(
            WorkflowActionArtifact.make({
              kind: "PullRequestOpened",
              workspace: selected.config.id,
              issue: decodeWorkItem("#1500"),
              url: "https://github.com/owner/repo/pull/1500",
              origin: input.origin,
            }),
          ),
        ),
    } satisfies typeof emptySourceControl;
    const toolNames = yield* Ref.make<ReadonlyArray<string>>([]);
    const callPublish = (request: HarnessRequest) => {
      const execute = request.engineTools?.find(({ name }) => name === "publish-pull-request")?.execute;
      if (!execute || scenario.agentPublishes === false) return Effect.void;
      return Effect.promise(() => Promise.resolve(execute({ title: "Publish", body: "Closes #1445" })));
    };
    const { runner, coordination } = yield* testProgram(
      [],
      {
        registry: { ...emptyRegistry, workspaces: [githubWorkspace] },
        sourceControl,
        projectedMembers: scenario.projectedMembers ?? ["Tools"],
        coordination: (service) => ({
          ...service,
          read: (ref) =>
            service
              .read(ref)
              .pipe(Effect.map((view) => ({ ...view, stackedOn: scenario.stackedOn ?? null }))),
        }),
        run: (request) =>
          Stream.fromEffect(
            Ref.set(toolNames, request.engineTools?.map(({ name }) => name) ?? []).pipe(
              Effect.andThen(callPublish(request)),
              Effect.andThen(Ref.set(runEnded, true)),
              Effect.andThen(resultEvent(output)),
            ),
          ),
      },
      workflowServiceFor(publishedCopy, issueTrackerWorkflowCatalogContribution("github").entries),
    );
    const outcomes = yield* Effect.forEach(
      Array.from({ length: scenario.executions ?? 1 }),
      () => runner.execute(issueAdmission),
      { concurrency: 1 },
    );
    const ledger = yield* RunLedger;
    const [run] = yield* ledger.listRuns(1);
    const plan = run ? yield* ledger.getRunPlan(run.id) : null;
    return {
      outcomes,
      run,
      planTools: plan?.tools,
      toolNames: yield* Ref.get(toolNames),
      writes: yield* Ref.get(writes),
      attempts: (yield* Ref.get(coordination.attempts)).map(({ outcome, reason }) => ({ outcome, reason })),
      nextRunIssues: yield* previousResultIssues(),
    };
  },
  Effect.provide(Layer.merge(requirements, worktreeLayer)),
  Effect.scoped,
);

const missingReason = (found: string) =>
  `the Work item has no open pull request for branch 1445 on base main${found}`;

const openPullRequestOn = (baseBranch: string): ResolvedPullRequest => ({
  number: 1400,
  url: "https://github.com/owner/repo/pull/1400",
  headBranch: "1445",
  baseBranch,
});

describe("WorkflowRun", () => {
  it.effect("gives the publish-pull-request tool only to an Operation whose Transition names its entry", () =>
    Effect.gen(function* () {
      const publishing = yield* runPublishing(publishingDocument);
      const notifying = yield* runPublishing(document);

      assert.deepStrictEqual(
        { planTools: publishing.planTools, toolNames: publishing.toolNames, writes: publishing.writes },
        {
          planTools: ["publish-pull-request"],
          toolNames: ["publish-pull-request"],
          writes: [
            `open ${publishing.run?.branch} ${keyOf(issue)}:${publishing.run?.operation}:${publishing.run?.id}:publish-pull-request`,
          ],
        },
      );
      assert.deepStrictEqual(
        { planTools: notifying.planTools, toolNames: notifying.toolNames, writes: notifying.writes },
        { planTools: [], toolNames: [], writes: [] },
      );
    }),
  );

  it.effect("completes the step with no write after the Run when the pull request is open", () =>
    Effect.gen(function* () {
      const published = yield* runPublishing(publishingDocument, {
        existing: openPullRequestOn("main"),
        agentPublishes: false,
      });

      assert.deepStrictEqual(
        { outcomes: published.outcomes, attempts: published.attempts, writes: published.writes },
        { outcomes: ["completed"], attempts: [{ outcome: "succeeded", reason: undefined }], writes: [] },
      );
    }),
  );

  it.effect.each([
    { name: "no open pull request", existing: undefined, found: "" },
    {
      name: "an open pull request on a different base",
      existing: openPullRequestOn("release"),
      found: ": its open pull request #1400 has base release",
    },
  ])(
    "fails the attempt and tells the next agent to call the tool when the Run ends with $name",
    ({ existing, found }) =>
      Effect.gen(function* () {
        const unpublished = yield* runPublishing(publishingDocument, {
          existing,
          agentPublishes: false,
          executions: 2,
        });
        const personText = `The agent did not publish the pull request: ${missingReason(found)}.`;

        assert.deepStrictEqual(
          {
            outcomes: unpublished.outcomes,
            attempts: unpublished.attempts,
            writes: unpublished.writes,
            nextRunIssues: unpublished.nextRunIssues,
          },
          {
            outcomes: ["retry", "retry"],
            attempts: [
              { outcome: "failed", reason: personText },
              { outcome: "failed", reason: personText },
            ],
            writes: [],
            nextRunIssues: [
              `Your previous Run did not publish its pull request: ${missingReason(found)}. Call the publish-pull-request tool before you return the result.`,
            ],
          },
        );
      }),
  );

  it.effect(
    "passes a stacked Work item when the tool opened its pull request on the branch below and stacked it",
    () =>
      Effect.gen(function* () {
        const stackedRun = yield* runPublishing(publishingDocument, { stackedOn: stackedOnBelow });

        assert.deepStrictEqual(
          { outcomes: stackedRun.outcomes, attempts: stackedRun.attempts, writes: stackedRun.writes },
          {
            outcomes: ["completed"],
            attempts: [{ outcome: "succeeded", reason: undefined }],
            writes: [
              `open ${stackedRun.run?.branch} ${keyOf(issue)}:${stackedRun.run?.operation}:${stackedRun.run?.id}:publish-pull-request`,
              "stack 1500 on 1400",
            ],
          },
        );
      }),
  );

  it.effect(
    "fails the attempt of a stacked Work item whose pull request is on the branch below but in no stack",
    () =>
      Effect.gen(function* () {
        const unstacked = yield* runPublishing(publishingDocument, {
          stackedOn: stackedOnBelow,
          existing: { ...openPullRequestOn("1400-below"), number: 1490 },
          agentPublishes: false,
        });

        assert.deepStrictEqual(
          { outcomes: unstacked.outcomes, attempts: unstacked.attempts },
          {
            outcomes: ["retry"],
            attempts: [
              {
                outcome: "failed",
                reason:
                  "The agent did not publish the pull request: the Work item's open pull request #1490 is not in the stack of pull request #1400 below it.",
              },
            ],
          },
        );
      }),
  );

  it.effect("records no failed attempt when the pull request read fails with a retryable error", () =>
    Effect.gen(function* () {
      const unread = yield* runPublishing(publishingDocument, { readFailsAfterRun: true });

      assert.deepStrictEqual(
        { outcomes: unread.outcomes, attempts: unread.attempts },
        { outcomes: ["retry"], attempts: [] },
      );
    }),
  );

  it.effect("rejects the Run Plan with no attempt when the Harness gives no Tools", () =>
    Effect.gen(function* () {
      const toolless = yield* runPublishing(publishingDocument, { projectedMembers: [] });

      assert.deepStrictEqual(
        { outcomes: toolless.outcomes, attempts: toolless.attempts, toolNames: toolless.toolNames },
        { outcomes: ["waiting"], attempts: [], toolNames: [] },
      );
    }),
  );
});
