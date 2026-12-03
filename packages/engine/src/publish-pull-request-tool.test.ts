import {
  BranchName,
  keyOf,
  type StackedOn,
  WorkflowActionArtifact,
  WorkItemId,
  type WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import type { AnyTool } from "@tanstack/ai";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";

import { Coordination, fold } from "./coordination";
import { type BranchDivergence, GitError } from "./git";
import { IssueTracker, IssueTrackerError } from "./issue-tracker";
import type { PublicationInput } from "./pull-request-publication";
import {
  belowBranch,
  issue,
  mergedBelow,
  openBelow,
  openPullRequest,
  runBranch,
  stackedOnBelow,
  workspace,
} from "./pull-request-publication-fixtures";
import { record } from "./run-ledger-fixtures";
import {
  emptyService as emptySourceControl,
  type PullRequestState,
  type ResolvedPullRequest,
  SourceControlProvider,
  type WorkflowPullRequestInput,
} from "./source-control";
import { memoryLayer as workflowArtifactStoreLayer, WorkflowArtifactStore } from "./workflow-artifact-store";
import { admission } from "./workflow-run-admissions-fixtures";
import * as EngineTools from "./workflow-run-engine-tools";
import * as Worktree from "./worktree";
import { fakeFs, fakeGit, makeRecorder, provide } from "./worktree-fixtures";

const issueAdmission = {
  ...admission,
  event: { ...admission.event, key: issue, workspace: workspace.config.id },
};
const writeKey = `${keyOf(issue)}:implement:run-1445:publish-pull-request`;
const ahead: BranchDivergence = { ahead: 1, behind: 0 };
const rejectedPush = new GitError({ command: "git push", message: "push rejected", retryable: false });
const closedBelow: PullRequestState = { state: "closed", headBranch: belowBranch, baseBranch: "main" };
const stackRefused = new IssueTrackerError({
  reason: "unavailable",
  retryable: false,
  message: "GitHub refused the stack",
});

interface Scenario {
  readonly branch?: string;
  readonly divergence?: BranchDivergence;
  readonly divergenceByBase?: Readonly<Record<string, BranchDivergence>>;
  readonly existing?: ResolvedPullRequest;
  readonly stackedOn?: StackedOn;
  readonly below?: PullRequestState;
  readonly stackFailsOnce?: boolean;
  readonly pushFailure?: GitError;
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

const publicationTools = Effect.fn("test.publicationTools")(function* (scenario: Scenario) {
  const recorder = yield* makeRecorder();
  const opened = yield* Ref.make<ReadonlyArray<WorkflowPullRequestInput>>([]);
  const existing = yield* Ref.make(scenario.existing ?? null);
  const stacked = yield* Ref.make<ReadonlyArray<readonly [number, number]>>([]);
  const git = fakeGit(recorder, {
    divergence: scenario.divergence ?? ahead,
    divergenceByBase: scenario.divergenceByBase,
  });
  const pushFailure = scenario.pushFailure;
  const pushBranch = (repoPath: string, remoteUrl: string, branch: string) =>
    git
      .pushBranch(repoPath, remoteUrl, branch)
      .pipe(Effect.andThen(pushFailure ? Effect.fail(pushFailure) : Effect.void));
  const sourceControl = {
    ...emptySourceControl,
    resolvePullRequest: () => Ref.get(existing),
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
    { run, admission: issueAdmission },
  );
  return { tools, recorder, opened, existing, stacked };
});

const publishExecutor = (tools: ReadonlyArray<AnyTool>) => {
  const execute = tools.find(({ name }) => name === "publish-pull-request")?.execute;
  if (execute === undefined) return assert.fail("publish-pull-request tool is missing a server executor");
  return execute;
};

const callPublish = (tools: ReadonlyArray<AnyTool>, input: typeof PublicationInput.Encoded) =>
  Effect.promise(() => Promise.resolve(publishExecutor(tools)(input)));

const publishWith = Effect.fn("test.publishWith")(function* (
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
        stack: null,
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
          stack: null,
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
          pushed: [runBranch],
        },
        {
          scenario: { divergence: { ahead: 0, behind: 0 } },
          input: content,
          expected: { step: "push", reason: `head ${runBranch} is not ahead of origin/main` },
          pushed: [],
        },
        {
          scenario: {
            stackedOn: stackedOnBelow,
            divergenceByBase: { main: ahead, [belowBranch]: { ahead: 0, behind: 0 } },
          },
          input: content,
          expected: { step: "push", reason: `head ${runBranch} is not ahead of origin/${belowBranch}` },
          pushed: [],
        },
        {
          scenario: { stackedOn: stackedOnBelow, below: { ...openBelow, headBranch: "production" } },
          input: content,
          expected: {
            step: "base",
            reason: `the pull request #1400 that the Work item is stacked on has head production, not the branch ${belowBranch} that the Engine cut from`,
          },
          pushed: [],
        },
        {
          scenario: { stackedOn: stackedOnBelow, below: closedBelow },
          input: content,
          expected: {
            step: "base",
            reason: "the pull request #1400 that the Work item is stacked on is closed without a merge",
          },
          pushed: [],
        },
        {
          scenario: { branch: "my-feature" },
          input: content,
          expected: {
            step: "push",
            reason:
              "branch my-feature does not belong to #1445, so the tool does not open a pull request from it",
          },
          pushed: [],
        },
        {
          scenario: { existing: { ...openPullRequest, headBranch: "my-feature" } },
          input: {},
          expected: {
            step: "find",
            reason: `the open pull request #1490 has head my-feature, not this Run's branch ${runBranch}`,
          },
          pushed: [],
        },
        {
          scenario: {},
          input: { title: "  ", body: "Closes #1445" },
          expected: {
            step: "input",
            reason: "a non-blank title and a body are required to open a pull request",
          },
          pushed: [],
        },
        {
          scenario: {},
          input: { title: "Publish the pull request" },
          expected: {
            step: "input",
            reason: "a non-blank title and a body are required to open a pull request",
          },
          pushed: [],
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
        cases.map(({ pushed }) => [...pushed]),
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("opens a stacked Work item's pull request on the branch below, then stacks it one time", () =>
    Effect.gen(function* () {
      const { tools, opened, stacked } = yield* publicationTools({ stackedOn: stackedOnBelow });

      const result = yield* callPublish(tools, content);

      assert.deepStrictEqual(
        {
          result,
          bases: (yield* Ref.get(opened)).map(({ baseBranch }) => baseBranch),
          stacked: yield* Ref.get(stacked),
        },
        {
          result: {
            status: "published",
            number: 1500,
            url: "https://github.com/owner/repo/pull/1500",
            base: belowBranch,
            created: true,
            stack: 7,
          },
          bases: [belowBranch],
          stacked: [[1400, 1500]],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("opens on the base the pull request below had when that pull request is merged", () =>
    Effect.gen(function* () {
      const { tools, opened, stacked } = yield* publicationTools({
        stackedOn: stackedOnBelow,
        below: mergedBelow,
      });

      const result = yield* callPublish(tools, content);

      assert.deepStrictEqual(
        {
          result,
          bases: (yield* Ref.get(opened)).map(({ baseBranch }) => baseBranch),
          stacked: yield* Ref.get(stacked),
        },
        {
          result: {
            status: "published",
            number: 1500,
            url: "https://github.com/owner/repo/pull/1500",
            base: "1399-lower",
            created: true,
            stack: null,
          },
          bases: ["1399-lower"],
          stacked: [],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("names the base found and the base expected, then publishes after the agent corrects it", () =>
    Effect.gen(function* () {
      const { tools, existing, stacked, recorder } = yield* publicationTools({
        stackedOn: stackedOnBelow,
        existing: openPullRequest,
      });

      const wrongBase = yield* callPublish(tools, {});
      const pushedBeforeCorrection = (yield* Ref.get(recorder.pushedBranches)).length;
      yield* Ref.set(existing, { ...openPullRequest, baseBranch: belowBranch });
      const corrected = yield* callPublish(tools, {});

      assert.deepStrictEqual(
        { wrongBase, pushedBeforeCorrection, corrected, stacked: yield* Ref.get(stacked) },
        {
          wrongBase: {
            status: "failed",
            step: "base",
            reason: `the open pull request #1490 has base main, but the expected base is ${belowBranch}`,
          },
          pushedBeforeCorrection: 0,
          corrected: {
            status: "published",
            number: 1490,
            url: "https://github.com/owner/repo/pull/1490",
            base: belowBranch,
            created: false,
            stack: 7,
          },
          stacked: [[1400, 1490]],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("fails at the stack step with the pull request open, and a second call opens no second one", () =>
    Effect.gen(function* () {
      const { tools, opened, stacked } = yield* publicationTools({
        stackedOn: stackedOnBelow,
        stackFailsOnce: true,
      });

      const first = yield* callPublish(tools, content);
      const second = yield* callPublish(tools, content);

      assert.deepStrictEqual(
        {
          first,
          second,
          opened: (yield* Ref.get(opened)).length,
          stacked: yield* Ref.get(stacked),
        },
        {
          first: { status: "failed", step: "stack", reason: "GitHub refused the stack" },
          second: {
            status: "published",
            number: 1500,
            url: "https://github.com/owner/repo/pull/1500",
            base: belowBranch,
            created: false,
            stack: 7,
          },
          opened: 1,
          stacked: [
            [1400, 1500],
            [1400, 1500],
          ],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("records a pull request it opened when the Run stops during the call", () =>
    Effect.gen(function* () {
      const openGate = { opening: yield* Deferred.make<void>(), release: yield* Deferred.make<void>() };
      const runScope = yield* Scope.make();
      const { tools } = yield* publicationTools({ openGate }).pipe(Scope.provide(runScope));

      const pending = Promise.resolve(publishExecutor(tools)(content));
      yield* Deferred.await(openGate.opening);
      const stopping = yield* Effect.forkChild(Scope.close(runScope, Exit.void));
      yield* Effect.yieldNow;
      yield* Deferred.succeed(openGate.release, undefined);
      yield* Fiber.join(stopping);
      yield* Effect.promise(() => pending.catch(() => undefined));

      assert.deepStrictEqual(
        (yield* (yield* WorkflowArtifactStore).all).map(({ kind, url }) => ({ kind, url })),
        [{ kind: "PullRequestOpened", url: "https://github.com/owner/repo/pull/1500" }],
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );
});
