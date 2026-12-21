import {
  BranchName,
  IssueTrackerType,
  keyOf,
  type StackedOn,
  type TrackerItem,
  WorkflowActionArtifact,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowWorkspaceSelection,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import type { HarnessRequest } from "./harness";
import { IssueTracker, IssueTrackerError } from "./issue-tracker";
import { issueTrackerWorkflowCatalogContribution } from "./issue-workflow-catalog";
import { emptyRegistry, type RegisteredWorkspace } from "./projector";
import {
  belowBranch,
  openBelow,
  openPullRequestIn,
  stackedOnBelow,
} from "./pull-request-publication-fixtures";
import { RequestCaller } from "./request-budget";
import { RunLedger } from "./run-ledger";
import { emptyService as emptySourceControl, type ResolvedPullRequest } from "./source-control";
import { actionEntryFor } from "./workflow-action-registry";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { temporaryStore, withWorkflows } from "./workflow-fixtures";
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
    worktrees: { setup: "not-needed" },
  }),
} satisfies RegisteredWorkspace;

const issue = WorkItemRef.cases.Issue.make({
  workspace: githubWorkspace.config.id,
  id: decodeWorkItem("#1445"),
});
const admissionOf = (item: TrackerItem) => ({
  ...admission,
  event: { ...admission.event, key: item, workspace: githubWorkspace.config.id },
});
const pullRequestItem = WorkItemRef.cases.PullRequest.make({
  workspace: githubWorkspace.config.id,
  number: 1490,
});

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
  pushBranchIfAhead: () => Effect.succeed(true),
  branchPosition: () => Effect.succeed({ cutFrom: "cut-from", behind: [] }),
  itemBranch: () => Effect.succeed(null),
});

const retryableReadFailure = new IssueTrackerError({
  reason: "unavailable",
  retryable: true,
  message: "GitHub did not answer",
});

interface PublishingScenario {
  readonly item?: TrackerItem;
  readonly stackedOn?: StackedOn;
  readonly existing?: ResolvedPullRequest;
  readonly stackedAtStart?: ReadonlyArray<number>;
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
    const stacked = yield* Ref.make<ReadonlyArray<number>>(scenario.stackedAtStart ?? []);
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
      pullRequestState: () => Effect.succeed({ ...openBelow }),
      recordPullRequestPush: (selected, pullRequest, origin) =>
        Effect.succeed(
          WorkflowActionArtifact.make({
            kind: "PullRequestUpdated",
            workspace: selected.config.id,
            issue: decodeWorkItem(`#${pullRequest.number}`),
            url: pullRequest.url,
            origin,
          }),
        ),
      placeInStack: (_selected, below, pullRequests) =>
        recordWrite(`stack ${pullRequests.join(",")} on ${below}`).pipe(
          Effect.andThen(Ref.update(stacked, (current) => [...current, ...pullRequests])),
          Effect.as(7),
        ),
      openPullRequests: () =>
        Effect.all([Ref.get(openPullRequests), Ref.get(stacked)], { concurrency: 1 }).pipe(
          Effect.map(([current, stackedNumbers]) => [
            openPullRequestIn(1400, belowBranch, { number: 7, position: 1, size: 2 }),
            ...current.map(({ number, headBranch }) =>
              openPullRequestIn(
                number,
                headBranch,
                stackedNumbers.includes(number) ? { number: 7, position: 2, size: 2 } : null,
              ),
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
    const issueTracker = yield* IssueTracker;
    const { runner, coordination } = yield* testProgram(
      [],
      {
        registry: { ...emptyRegistry, workspaces: [githubWorkspace] },
        issueTracker: {
          ...issueTracker,
          openBlockerIds: () => Effect.succeed(scenario.stackedOn ? ["#1400"] : []),
        },
        sourceControl,
        projectedMembers: scenario.projectedMembers ?? ["Tools"],
        coordination: (service) => ({
          ...service,
          read: (ref) =>
            service
              .read(ref)
              .pipe(Effect.map((view) => ({ ...view, stackedOn: scenario.stackedOn ?? null }))),
          stackedOnIn: () => Effect.succeed([]),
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
      () => runner.execute(admissionOf(scenario.item ?? issue)),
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
      artifacts: (yield* (yield* WorkflowArtifactStore).all).map(({ kind }) => kind),
    };
  },
  Effect.provide(Layer.merge(requirements, worktreeLayer)),
  Effect.scoped,
);

const openPullRequestOn = (baseBranch: string): ResolvedPullRequest => ({
  number: 1400,
  url: "https://github.com/owner/repo/pull/1400",
  headBranch: "1445",
  baseBranch,
});

const openOnMain = openPullRequestOn("main");
const openPullRequest1490 = { ...openOnMain, number: 1490 };

describe("WorkflowRun", () => {
  it.effect(
    "gives the publish-pull-request and stack-state tools only to an Operation whose Transition names its entry",
    () =>
      Effect.gen(function* () {
        const publishing = yield* runPublishing(publishingDocument);
        const notifying = yield* runPublishing(document);

        assert.deepStrictEqual(
          { planTools: publishing.planTools, toolNames: publishing.toolNames, writes: publishing.writes },
          {
            planTools: ["publish-pull-request", "restack-pull-request", "verify-publication", "stack-state"],
            toolNames: ["publish-pull-request", "restack-pull-request", "verify-publication", "stack-state"],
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
    { name: "no open pull request", existing: undefined, reason: "the Work item has no open pull request" },
    {
      name: "an open pull request outside the stack of its blockers",
      existing: openPullRequest1490,
      reason: "pull request #1490 is not above the pull requests #1400 of the blockers in one stack",
    },
  ])(
    "fails the attempt and tells the next agent to call the tool when the Run ends with $name",
    ({ existing, reason }) =>
      Effect.gen(function* () {
        const unpublished = yield* runPublishing(publishingDocument, {
          existing,
          stackedOn: stackedOnBelow,
          agentPublishes: false,
          executions: 2,
        });
        const personText = `The agent did not publish the pull request: ${reason}.`;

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
              `Your previous Run did not publish its pull request: ${reason}. Call the publish-pull-request tool before you return the result.`,
            ],
          },
        );
      }),
  );

  it.effect(
    "passes a pull request above its blockers in their stack on a base that differs from the stackedOn record",
    () =>
      Effect.gen(function* () {
        const moved = yield* runPublishing(publishingDocument, {
          existing: { ...openPullRequest1490, baseBranch: "1450-sibling" },
          stackedOn: stackedOnBelow,
          stackedAtStart: [1490],
          agentPublishes: false,
        });

        assert.deepStrictEqual(
          { outcomes: moved.outcomes, attempts: moved.attempts, writes: moved.writes },
          { outcomes: ["completed"], attempts: [{ outcome: "succeeded", reason: undefined }], writes: [] },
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

  it.effect(
    "creates a Workflow with a pull request Trigger and this action with no incomplete diagnostic",
    () =>
      Effect.gen(function* () {
        const storePath = yield* temporaryStore();
        const templates = yield* withWorkflows(storePath, ({ templates }) => templates);
        const stacked = templates.find(({ id }) => id === "github-stacked-implement");
        if (stacked === undefined) return assert.fail("Missing the Stacked implement template");
        const pullRequestTriggered = WorkflowDocument.make({
          ...stacked.document,
          triggers: stacked.document.triggers.map(({ id, start }) => ({
            id,
            entry: WorkflowCatalogKey.make("github.pull-request-checks-failed"),
            parameters: [],
            start,
          })),
        });

        const created = yield* withWorkflows(storePath, ({ create }) =>
          create({ document: pullRequestTriggered }),
        );

        assert.deepStrictEqual(
          created.diagnostics.filter((diagnostic) => diagnostic.class === "incomplete"),
          [],
        );
      }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.effect("records PullRequestUpdated when the round on a pull request item pushed", () =>
    Effect.gen(function* () {
      const pushedRound = yield* runPublishing(publishingDocument, {
        item: pullRequestItem,
        existing: openPullRequest1490,
      });

      assert.deepStrictEqual(
        {
          outcomes: pushedRound.outcomes,
          attempts: pushedRound.attempts,
          writes: pushedRound.writes,
          artifacts: pushedRound.artifacts,
        },
        {
          outcomes: ["completed"],
          attempts: [{ outcome: "succeeded", reason: undefined }],
          writes: [],
          artifacts: ["PullRequestUpdated", "PullRequestUpdated"],
        },
      );
    }),
  );

  it.effect("declines a pull request item whose branch has a commit that is not pushed", () =>
    Effect.gen(function* () {
      const entry = actionEntryFor(publishEntry);
      if (entry === undefined) return assert.fail("Missing the publish action entry");

      const failure = yield* Effect.flip(
        entry.target({
          entry: entry.row,
          admission: admissionOf(pullRequestItem),
          workspaces: [githubWorkspace],
          inputs: {},
          parameters: [],
          workspace: githubWorkspace.config.id,
          sourceControl: {
            ...emptySourceControl,
            resolvePullRequest: () => Exit.succeed(openPullRequest1490),
          },
          worktrees: yield* WorktreeManager,
          runBranch: "1445",
        }),
      );

      assert.deepStrictEqual(
        { reason: failure.reason, decline: failure.decline, message: failure.message },
        {
          reason: "declined",
          decline: "unpublished",
          message: "branch 1445 has a commit that is not pushed to pull request #1490",
        },
      );
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(
        Layer.mock(WorktreeManager, {
          itemBranch: (_workspace, branch) => Effect.succeed({ branch, unpushedCommits: 1 }),
        }),
      ),
    ),
  );
});
