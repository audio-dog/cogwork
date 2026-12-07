import {
  BranchName,
  keyOf,
  type StackedOn,
  type TrackerItem,
  WorkflowActionArtifact,
  WorkItemId,
  WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import { assert } from "@effect/vitest";
import type { AnyTool } from "@tanstack/ai";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import { Coordination, fold } from "./coordination";
import type { BranchDivergence, GitError } from "./git";
import { IssueTracker, IssueTrackerError } from "./issue-tracker";
import type { PublicationInput } from "./pull-request-publication";
import { issue, openBelow, openPullRequest, runBranch, workspace } from "./pull-request-publication-fixtures";
import { record } from "./run-ledger-fixtures";
import {
  emptyService as emptySourceControl,
  type PullRequestState,
  type ResolvedPullRequest,
  SourceControlProvider,
  type WorkflowPullRequestInput,
} from "./source-control";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { admission } from "./workflow-run-admissions-fixtures";
import * as EngineTools from "./workflow-run-engine-tools";
import * as Worktree from "./worktree";
import { fakeFs, fakeGit, provide, WorktreeRecorder } from "./worktree-fixtures";
import type { RequestBudgetService } from "./request-budget";

const admissionOf = (item: TrackerItem) => ({
  ...admission,
  event: { ...admission.event, key: item, workspace: workspace.config.id },
});
export const writeKey = `${keyOf(issue)}:implement:run-1445:publish-pull-request`;
export const pullRequestItem = WorkItemRef.cases.PullRequest.make({
  workspace: workspace.config.id,
  number: openPullRequest.number,
});
export const budgetCredential = "github/owner";

export const ahead: BranchDivergence = { ahead: 1, behind: 0 };
const stackRefused = new IssueTrackerError({
  reason: "unavailable",
  retryable: false,
  message: "GitHub refused the stack",
});

interface Scenario {
  readonly item?: TrackerItem;
  readonly remoteBranches?: ReadonlyArray<string>;
  readonly branch?: string;
  readonly divergence?: BranchDivergence;
  readonly divergenceByBase?: Readonly<Record<string, BranchDivergence>>;
  readonly existing?: ResolvedPullRequest;
  readonly stackedOn?: StackedOn;
  readonly below?: PullRequestState;
  readonly stackFailsOnce?: boolean;
  readonly pushFailure?: GitError;
  readonly findBudget?: RequestBudgetService;
  readonly openGate?: {
    readonly opening: Deferred.Deferred<void>;
    readonly release: Deferred.Deferred<void>;
  };
}

const openedArtifact = (
  selected: { readonly config: { readonly id: WorkspaceId } },
  input: WorkflowPullRequestInput,
) =>
  WorkflowActionArtifact.make({
    kind: "PullRequestOpened",
    workspace: selected.config.id,
    issue: WorkItemId.make("#1500"),
    url: "https://github.com/owner/repo/pull/1500",
    origin: input.origin,
  });

const waitAtGate = (gate: Scenario["openGate"]) =>
  gate
    ? Deferred.succeed(gate.opening, undefined).pipe(Effect.andThen(Deferred.await(gate.release)))
    : Effect.void;

const coordinationWith = (stackedOn: StackedOn | null) =>
  Layer.mock(Coordination, {
    fold,
    read: () =>
      Effect.succeed(
        fold(
          { claim: null, attempts: [], handbacks: [], parks: [], revision: null, stackedOn },
          "cogwork",
          0,
        ),
      ),
  });

export const publicationTools = Effect.fn("test.publicationTools")(function* (scenario: Scenario) {
  const recorder = yield* WorktreeRecorder;
  const opened = yield* Ref.make<ReadonlyArray<WorkflowPullRequestInput>>([]);
  const existing = yield* Ref.make(scenario.existing ?? null);
  const stacked = yield* Ref.make<ReadonlyArray<readonly [number, number]>>([]);
  const git = fakeGit(recorder, {
    divergence: scenario.divergence ?? ahead,
    divergenceByBase: scenario.divergenceByBase,
    remoteBranches: scenario.remoteBranches,
  });
  const pushFailure = scenario.pushFailure;
  const pushBranch = (repoPath: string, remoteUrl: string, branch: string) =>
    git
      .pushBranch(repoPath, remoteUrl, branch)
      .pipe(Effect.andThen(pushFailure ? Effect.fail(pushFailure) : Effect.void));
  const sourceControl = {
    ...emptySourceControl,
    resolvePullRequest: () =>
      Effect.andThen(scenario.findBudget?.admit(budgetCredential, "core") ?? Effect.void, Ref.get(existing)),
    recordPullRequestPush: (selected, pullRequest, origin) =>
      Effect.succeed(
        WorkflowActionArtifact.make({
          kind: "PullRequestUpdated",
          workspace: selected.config.id,
          issue: WorkItemId.make(`#${pullRequest.number}`),
          url: pullRequest.url,
          origin,
        }),
      ),
    pullRequestState: () => Effect.succeed(scenario.below ?? openBelow),
    stackPullRequest: (_selected, below, pullRequest) =>
      Ref.updateAndGet(stacked, (current) => [...current, [below, pullRequest] as const]).pipe(
        Effect.flatMap((calls) =>
          scenario.stackFailsOnce && calls.length === 1 ? Effect.fail(stackRefused) : Effect.succeed(7),
        ),
      ),
    openWorkflowPullRequest: (selected, input) =>
      waitAtGate(scenario.openGate).pipe(
        Effect.andThen(Ref.update(opened, (current) => [...current, input])),
        Effect.andThen(
          Ref.set(existing, {
            number: 1500,
            url: "https://github.com/owner/repo/pull/1500",
            headBranch: input.headBranch,
            baseBranch: input.baseBranch,
          }),
        ),
        Effect.as(openedArtifact(selected, input)),
      ),
  } satisfies typeof emptySourceControl;
  const run = record("run-1445", 1, {
    branch: BranchName.make(scenario.branch ?? runBranch),
    operation: "implement",
  });
  const worktreeLayer = Layer.effect(Worktree.WorktreeManager, Worktree.make).pipe(
    Layer.provide(provide({ ...git, pushBranch }, fakeFs(recorder, {}))),
  );
  const build = yield* Effect.provide(
    EngineTools.make,
    Layer.mergeAll(
      worktreeLayer,
      Layer.mock(IssueTracker, {}),
      Layer.succeed(SourceControlProvider, sourceControl),
      coordinationWith(scenario.stackedOn ?? null),
    ),
  );
  const { tools } = yield* build(
    new Set(["publish-pull-request"]),
    [],
    { workspace, path: `/repo.worktrees/${runBranch}` },
    { run, admission: admissionOf(scenario.item ?? issue) },
  );
  return { tools, recorder, opened, existing, stacked };
}, Effect.provide(WorktreeRecorder.layer));

export const publishExecutor = (tools: ReadonlyArray<AnyTool>) => {
  const execute = tools.find(({ name }) => name === "publish-pull-request")?.execute;
  if (execute === undefined) return assert.fail("publish-pull-request tool is missing a server executor");
  return execute;
};

export const callPublish = (tools: ReadonlyArray<AnyTool>, input: typeof PublicationInput.Encoded) =>
  Effect.promise(() => Promise.resolve(publishExecutor(tools)(input)));

export const publishWith = Effect.fn("test.publishWith")(function* (
  scenario: Scenario,
  input: typeof PublicationInput.Encoded,
) {
  const { tools, recorder, opened } = yield* publicationTools(scenario);
  const result = yield* callPublish(tools, input);
  return {
    result,
    pushed: (yield* Ref.get(recorder.pushedBranches)).map(({ branch }) => branch),
    opened: yield* Ref.get(opened),
    artifacts: yield* (yield* WorkflowArtifactStore).all,
  };
});

export const content = { title: "Publish the pull request", body: "Closes #1445" };
