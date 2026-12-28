import { BranchName, type StackedOn, type TrackerItem, WorkItemId, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import type { AnyTool } from "@tanstack/ai";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { Coordination, fold } from "./coordination";
import * as BranchLeases from "./git/branch-lease";
import { type BranchDivergence, GitError } from "./git/git";
import * as Worktree from "./git/worktree";
import { fakeFs, fakeGit, provide, WorktreeRecorder } from "./git/worktree-fixtures";
import { IssueTracker, IssueTrackerError } from "./issue-tracker/issue-tracker";
import { issue, runBranch, workspace } from "./pull-request-publication-fixtures";
import { record } from "./run-ledger-fixtures";
import {
  emptyService as emptySourceControl,
  type OpenPullRequest,
  type RequestBudget,
  type ResolvedPullRequest,
  SourceControlProvider,
  type StackedOnRecord,
} from "./source-control";
import type { StackStateResult } from "./stack-state-tool";
import { memoryLayer as workflowArtifactStoreLayer } from "./workflow-artifact-store";
import { admission } from "./workflow-run-admissions-fixtures";
import * as EngineTools from "./workflow-run-engine-tools";

const budgetRead = Effect.succeed<RequestBudget>({ remaining: 4_200, resetAt: "2026-12-07T10:06:00.000Z" });

interface Scenario {
  readonly item?: TrackerItem;
  readonly openBlockers?: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly open?: ReadonlyArray<OpenPullRequest>;
  readonly own?: ResolvedPullRequest;
  readonly stackedOn?: StackedOn;
  readonly records?: ReadonlyArray<StackedOnRecord>;
  readonly remoteBranches?: ReadonlyArray<string>;
  readonly fetchFailure?: GitError;
  readonly divergenceByBase?: Readonly<Record<string, BranchDivergence>>;
  readonly mergeBaseByBase?: Readonly<Record<string, string>>;
  readonly requestBudget?: Effect.Effect<RequestBudget, IssueTrackerError>;
}

const pullRequest = (
  number: number,
  headBranch: string,
  baseBranch: string,
  over: Partial<OpenPullRequest> = {},
): OpenPullRequest => ({
  number,
  headBranch,
  baseBranch,
  draft: false,
  author: "cogwork",
  byConnectedAccount: true,
  trustedAuthor: true,
  closingIssueNumbers: [],
  sameRepositoryHead: true,
  stack: null,
  ...over,
});

const stackStateExecutor = (tools: ReadonlyArray<AnyTool>) => {
  const execute = tools.find(({ name }) => name === "stack-state")?.execute;
  if (execute === undefined) return assert.fail("stack-state tool is missing a server executor");
  return execute;
};

const readStackState = Effect.fn("test.readStackState")(function* (scenario: Scenario) {
  const recorder = yield* WorktreeRecorder;
  const item = scenario.item ?? issue;
  const git = fakeGit(recorder, {
    remoteBranches: scenario.remoteBranches,
    fetchFailure: scenario.fetchFailure,
    divergenceByBase: scenario.divergenceByBase,
    mergeBaseByBase: scenario.mergeBaseByBase,
  });
  const pushBranch = () => Effect.die("stack-state pushed a branch");
  const readOnlyServices = Layer.mergeAll(
    Layer.effect(Worktree.WorktreeManager, Worktree.make).pipe(
      Layer.provide(provide({ ...git, pushBranch }, fakeFs(recorder, {}))),
    ),
    Layer.mock(IssueTracker, {
      openBlockerIds: (_workspace, id) => Effect.succeed(scenario.openBlockers?.[id] ?? []),
    }),
    Layer.mock(SourceControlProvider, {
      workflowCatalogContribution: emptySourceControl.workflowCatalogContribution,
      openPullRequests: () => Effect.succeed(scenario.open ?? []),
      resolvePullRequest: () => Effect.succeed(scenario.own ?? null),
      requestBudget: () => scenario.requestBudget ?? budgetRead,
    }),
    Layer.mock(Coordination, {
      fold,
      read: () =>
        Effect.succeed(
          fold(
            {
              claim: null,
              attempts: [],
              handbacks: [],
              parks: [],
              revision: null,
              stackedOn: scenario.stackedOn ?? null,
            },
            "cogwork",
            0,
          ),
        ),
      stackedOnIn: () => Effect.succeed(scenario.records ?? []),
    }),
    workflowArtifactStoreLayer,
    BranchLeases.layer,
  );
  const build = yield* Effect.provide(EngineTools.make, readOnlyServices);
  const { tools } = yield* build(
    new Set(["stack-state"]),
    [],
    { workspace, path: `/repo.worktrees/${runBranch}` },
    {
      run: record("run-1623", 1, { branch: BranchName.make(runBranch), operation: "implement" }),
      admission: { ...admission, event: { ...admission.event, key: item, workspace: workspace.config.id } },
    },
  );
  const state: StackStateResult = yield* Effect.promise(() => Promise.resolve(stackStateExecutor(tools)({})));
  return state;
}, Effect.provide(WorktreeRecorder.layer));

const stackedOnTop = (headBranch: string, pullRequestNumber: number): StackedOn => ({
  pullRequest: pullRequestNumber,
  headBranch: BranchName.make(headBranch),
  stack: 3,
});

describe("stack-state engine tool", () => {
  it.effect("returns no stacks and the Workspace base branch for an item with no open blockers", () =>
    Effect.gen(function* () {
      const state = yield* readStackState({
        open: [pullRequest(1500, "1500-other", "main")],
        remoteBranches: ["main"],
        mergeBaseByBase: { main: "c0ffee" },
      });

      assert.deepStrictEqual(state, {
        status: "read",
        workspaceBaseBranch: "main",
        blockers: [],
        stacks: [],
        branch: { name: runBranch, cutFrom: { branch: "main", commit: "c0ffee" } },
        requestBudget: { remaining: 4_200, resetAt: "2026-12-07T10:06:00.000Z" },
      });
    }),
  );

  it.effect(
    "returns the one stack that holds the blockers in order, with its top, its authors, and the commits the branch is behind",
    () =>
      Effect.gen(function* () {
        const state = yield* readStackState({
          openBlockers: { "#1445": ["#1401", "#1402"] },
          open: [
            pullRequest(1420, "1403-third", "1402-second", { stack: { number: 3, position: 3, size: 3 } }),
            pullRequest(1400, "1401-first", "main", {
              closingIssueNumbers: [1401],
              stack: { number: 3, position: 1, size: 3 },
            }),
            pullRequest(1410, "1402-second", "1401-first", {
              author: "a-member",
              byConnectedAccount: false,
              closingIssueNumbers: [1402],
              stack: { number: 3, position: 2, size: 3 },
            }),
            pullRequest(1500, "1500-other", "main"),
          ],
          stackedOn: stackedOnTop("1403-third", 1420),
          remoteBranches: ["1403-third"],
          divergenceByBase: { "1403-third": { ahead: 2, behind: 3 } },
          mergeBaseByBase: { "1403-third": "cut1420" },
        });

        assert.deepStrictEqual(state, {
          status: "read",
          workspaceBaseBranch: "main",
          blockers: [
            { id: "#1401", pullRequest: 1400 },
            { id: "#1402", pullRequest: 1410 },
          ],
          stacks: [
            {
              stack: 3,
              pullRequests: [
                {
                  number: 1400,
                  headBranch: "1401-first",
                  baseBranch: "main",
                  author: "cogwork",
                  byConnectedAccount: true,
                  sameRepository: true,
                },
                {
                  number: 1410,
                  headBranch: "1402-second",
                  baseBranch: "1401-first",
                  author: "a-member",
                  byConnectedAccount: false,
                  sameRepository: true,
                },
                {
                  number: 1420,
                  headBranch: "1403-third",
                  baseBranch: "1402-second",
                  author: "cogwork",
                  byConnectedAccount: true,
                  sameRepository: true,
                },
              ],
              top: 1420,
              base: "main",
              branchBehindTop: 3,
            },
          ],
          branch: { name: runBranch, cutFrom: { branch: "1403-third", commit: "cut1420" } },
          requestBudget: { remaining: 4_200, resetAt: "2026-12-07T10:06:00.000Z" },
        });
      }),
  );

  it.effect(
    "returns both stacks, each with its top and behind count, when the blockers are in two stacks",
    () =>
      Effect.gen(function* () {
        const state = yield* readStackState({
          openBlockers: { "#1445": ["#1401", "#1402"] },
          open: [
            pullRequest(1400, "1401-first", "main", {
              closingIssueNumbers: [1401],
              stack: { number: 3, position: 1, size: 1 },
            }),
            pullRequest(1410, "1402-second", "main", { closingIssueNumbers: [1402] }),
          ],
          divergenceByBase: {
            "1401-first": { ahead: 1, behind: 4 },
            "1402-second": { ahead: 1, behind: 6 },
          },
        });

        assert.deepStrictEqual(
          state.status === "read"
            ? state.stacks.map(({ stack, pullRequests, top, base, branchBehindTop }) => ({
                stack,
                pullRequests: pullRequests.map(({ number }) => number),
                top,
                base,
                branchBehindTop,
              }))
            : state,
          [
            { stack: 3, pullRequests: [1400], top: 1400, base: "main", branchBehindTop: 4 },
            { stack: null, pullRequests: [1410], top: 1410, base: "main", branchBehindTop: 6 },
          ],
        );
      }),
  );

  it.effect("reads the blockers of the Work item whose pull request a follow-up Run is on", () =>
    Effect.gen(function* () {
      const own = {
        number: 1490,
        url: "https://github.com/owner/repo/pull/1490",
        headBranch: runBranch,
        baseBranch: "1401-first",
      };
      const state = yield* readStackState({
        item: WorkItemRef.cases.PullRequest.make({ workspace: workspace.config.id, number: own.number }),
        own,
        openBlockers: { "#1445": ["#1401"] },
        records: [
          {
            item: issue,
            stackedOn: stackedOnTop("1401-first", 1400),
            closedAtMillis: null,
            mergedAtMillis: null,
          },
        ],
        remoteBranches: ["1401-first"],
        open: [
          pullRequest(1400, "1401-first", "main", { closingIssueNumbers: [1401] }),
          pullRequest(own.number, runBranch, "1401-first"),
        ],
        mergeBaseByBase: { "1401-first": "cut1400" },
      });

      assert.deepStrictEqual(
        state.status === "read" ? { blockers: state.blockers, branch: state.branch } : state,
        {
          blockers: [{ id: WorkItemId.make("#1401"), pullRequest: 1400 }],
          branch: { name: runBranch, cutFrom: { branch: "1401-first", commit: "cut1400" } },
        },
      );
    }),
  );

  it.effect("reports no cut commit when the branch that the Run was cut from is gone from the remote", () =>
    Effect.gen(function* () {
      const state = yield* readStackState({
        stackedOn: stackedOnTop("1401-first", 1400),
        fetchFailure: new GitError({
          command: "git fetch",
          message: "couldn't find remote ref refs/heads/1401-first",
          retryable: false,
        }),
        remoteBranches: ["main"],
        mergeBaseByBase: { main: "c0ffee", "1401-first": "cut1400" },
      });

      assert.deepStrictEqual(state.status === "read" ? state.branch : state, {
        name: runBranch,
        cutFrom: { branch: "1401-first", commit: null },
      });
    }),
  );

  it.effect("returns a read failure as data with its reason", () =>
    Effect.gen(function* () {
      const message = "GitHub rate limit exceeded; resuming after 2026-12-07T10:06:00.000Z";
      const state = yield* readStackState({
        requestBudget: Effect.fail(new IssueTrackerError({ reason: "rate-limited", message })),
      });

      assert.deepStrictEqual(state, { status: "failed", reason: message });
    }),
  );
});
