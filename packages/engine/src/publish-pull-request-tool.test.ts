import { BranchName, keyOf, WorkflowActionArtifact, WorkItemId, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import type { AnyTool } from "@tanstack/ai";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import { type BranchDivergence, GitError } from "./git";
import { IssueTracker } from "./issue-tracker";
import { record } from "./run-ledger-fixtures";
import {
  emptyService as emptySourceControl,
  type ResolvedPullRequest,
  SourceControlProvider,
  type WorkflowPullRequestInput,
} from "./source-control";
import { memoryLayer as workflowArtifactStoreLayer, WorkflowArtifactStore } from "./workflow-artifact-store";
import { admission } from "./workflow-run-admissions-fixtures";
import * as EngineTools from "./workflow-run-engine-tools";
import * as Worktree from "./worktree";
import { fakeFs, fakeGit, makeRecorder, provide, workspaceWith } from "./worktree-fixtures";

const workspace = workspaceWith();
const runBranch = "1445-publish-pull-request";
const issue = WorkItemRef.cases.Issue.make({ workspace: workspace.config.id, id: WorkItemId.make("#1445") });
const issueAdmission = {
  ...admission,
  event: { ...admission.event, key: issue, workspace: workspace.config.id },
};
const run = record("run-1445", 1, { branch: BranchName.make(runBranch), operation: "implement" });
const writeKey = `${keyOf(issue)}:implement:run-1445:publish-pull-request`;
const ahead: BranchDivergence = { ahead: 1, behind: 0 };
const openPullRequest: ResolvedPullRequest = {
  number: 1490,
  url: "https://github.com/owner/repo/pull/1490",
  headBranch: runBranch,
  baseBranch: "main",
};
const rejectedPush = new GitError({ command: "git push", message: "push rejected", retryable: false });

interface Scenario {
  readonly divergence?: BranchDivergence;
  readonly existing?: ResolvedPullRequest;
  readonly pushFailure?: GitError;
}

const publicationTools = Effect.fn("test.publicationTools")(function* (scenario: Scenario) {
  const recorder = yield* makeRecorder();
  const opened = yield* Ref.make<ReadonlyArray<WorkflowPullRequestInput>>([]);
  const git = fakeGit(recorder, { divergence: scenario.divergence ?? ahead });
  const pushFailure = scenario.pushFailure;
  const pushBranch = pushFailure ? () => Effect.fail(pushFailure) : git.pushBranch;
  const sourceControl = {
    ...emptySourceControl,
    resolvePullRequest: () => Effect.succeed(scenario.existing ?? null),
    openWorkflowPullRequest: (selected, input) =>
      Ref.update(opened, (current) => [...current, input]).pipe(
        Effect.as(
          WorkflowActionArtifact.make({
            kind: "PullRequestOpened",
            workspace: selected.config.id,
            issue: WorkItemId.make("#1500"),
            url: "https://github.com/owner/repo/pull/1500",
            origin: input.origin,
          }),
        ),
      ),
  } satisfies typeof emptySourceControl;
  const build = yield* EngineTools.make.pipe(
    Effect.provide(
      Layer.mergeAll(
        Layer.effect(Worktree.WorktreeManager, Worktree.make).pipe(
          Layer.provide(provide({ ...git, pushBranch }, fakeFs(recorder, {}))),
        ),
        Layer.mock(IssueTracker, {}),
        Layer.succeed(SourceControlProvider, sourceControl),
      ),
    ),
  );
  const { tools } = yield* build(
    new Set(["publish-pull-request"]),
    [],
    { workspace, path: `/repo.worktrees/${runBranch}` },
    { run, admission: issueAdmission },
  );
  return { tools, recorder, opened };
});

const publishExecutor = (tools: ReadonlyArray<AnyTool>) => {
  const execute = tools.find(({ name }) => name === "publish-pull-request")?.execute;
  if (execute === undefined) return assert.fail("publish-pull-request tool is missing a server executor");
  return execute;
};

const publishWith = Effect.fn("test.publishWith")(function* (scenario: Scenario, input: object) {
  const { tools, recorder, opened } = yield* publicationTools(scenario);
  const execute = publishExecutor(tools);
  const result = yield* Effect.promise(() => Promise.resolve(execute(input)));
  return {
    result,
    pushed: (yield* Ref.get(recorder.pushedBranches)).map(({ branch }) => branch),
    opened: yield* Ref.get(opened),
    artifacts: yield* (yield* WorkflowArtifactStore).all,
  };
});

const content = { title: "Publish the pull request", body: "Closes #1445" };

describe("publish-pull-request engine tool", () => {
  it.effect("pushes the Run's branch and opens one pull request against the Workspace base branch", () =>
    Effect.gen(function* () {
      const published = yield* publishWith({}, content);

      assert.deepStrictEqual(published.result, {
        status: "published",
        number: 1500,
        url: "https://github.com/owner/repo/pull/1500",
        base: "main",
        created: true,
      });
      assert.deepStrictEqual(published.pushed, [runBranch]);
      assert.deepStrictEqual(
        published.opened.map(({ headBranch, baseBranch, title, body, origin }) => ({
          headBranch,
          baseBranch,
          title,
          body,
          writeKey: origin.writeKey,
        })),
        [{ headBranch: runBranch, baseBranch: "main", ...content, writeKey }],
      );
      assert.deepStrictEqual(
        published.artifacts.map(({ kind, url, origin }) => ({
          kind,
          url,
          item: origin.item,
          writeKey: origin.writeKey,
        })),
        [
          {
            kind: "PullRequestOpened",
            url: "https://github.com/owner/repo/pull/1500",
            item: keyOf(issue),
            writeKey,
          },
        ],
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("pushes to an open pull request without a title or a body and opens nothing", () =>
    Effect.gen(function* () {
      const published = yield* publishWith({ existing: openPullRequest }, {});

      assert.deepStrictEqual(published, {
        result: {
          status: "published",
          number: 1490,
          url: "https://github.com/owner/repo/pull/1490",
          base: "main",
          created: false,
        },
        pushed: [runBranch],
        opened: [],
        artifacts: [],
      });
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("returns the step and the reason of a failure, and opens nothing after it", () =>
    Effect.gen(function* () {
      const cases = [
        {
          scenario: { pushFailure: rejectedPush },
          input: content,
          expected: { step: "push", reason: "push rejected" },
        },
        {
          scenario: { divergence: { ahead: 0, behind: 0 } },
          input: content,
          expected: { step: "push", reason: `head ${runBranch} is not ahead of origin/main` },
        },
        {
          scenario: {},
          input: { title: "  ", body: "Closes #1445" },
          expected: {
            step: "input",
            reason: "a non-blank title and a body are required to open a pull request",
          },
        },
        {
          scenario: {},
          input: { title: "Publish the pull request" },
          expected: {
            step: "input",
            reason: "a non-blank title and a body are required to open a pull request",
          },
        },
      ] as const;

      const outcomes = yield* Effect.forEach(cases, ({ scenario, input }) => publishWith(scenario, input), {
        concurrency: 1,
      });

      assert.deepStrictEqual(
        outcomes.map(({ result, opened, artifacts }) => ({ result, opened, artifacts })),
        cases.map(({ expected }) => ({
          result: { status: "failed", ...expected },
          opened: [],
          artifacts: [],
        })),
      );
      assert.deepStrictEqual(
        outcomes.map(({ pushed }) => pushed),
        [[], [], [], []],
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );
});
