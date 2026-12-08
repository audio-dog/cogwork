import {
  BranchName,
  keyOf,
  RunId,
  type StackedOn,
  type TrackerItem,
  WorkflowActionArtifact,
  WorkItemId,
  WorkItemRef,
} from "@cogwork/contracts";
import { assert } from "@effect/vitest";
import type { AnyTool } from "@tanstack/ai";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import * as BranchLeases from "./branch-lease";
import { Coordination, fold } from "./coordination";
import type { BranchDivergence, BranchPush, GitError } from "./git";
import { IssueTracker, IssueTrackerError } from "./issue-tracker";
import type { PublicationInput } from "./pull-request-publication";
import { issue, openPullRequestIn, runBranch, workspace } from "./pull-request-publication-fixtures";
import { isDirectlyAbove } from "./pull-request-publication-stack";
import type { RestackInput } from "./restack-pull-request-tool";
import { record } from "./run-ledger-fixtures";
import {
  emptyService as emptySourceControl,
  type OpenPullRequest,
  type ResolvedPullRequest,
  SourceControlProvider,
} from "./source-control";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { admission } from "./workflow-run-admissions-fixtures";
import * as EngineTools from "./workflow-run-engine-tools";
import * as Worktree from "./worktree";
import { fakeFs, fakeGit, provide, WorktreeRecorder } from "./worktree-fixtures";

const admissionOf = (item: TrackerItem) => ({
  ...admission,
  event: { ...admission.event, key: item, workspace: workspace.config.id },
});
export const writeKey = `${keyOf(issue)}:implement:run-1445:publish-pull-request`;
export const ahead: BranchDivergence = { ahead: 1, behind: 0 };
export const content = { title: "Publish the pull request", body: "Closes #1445" };
export const urlOf = (number: number) => `https://github.com/owner/repo/pull/${number}`;
export const blockerBranch = "1400-below";
export const siblingBranch = "1450-sibling";
export const blocker = openPullRequestIn(1400, blockerBranch, { number: 7, position: 1, size: 1 });
export const sibling = openPullRequestIn(
  1450,
  siblingBranch,
  { number: 7, position: 2, size: 2 },
  blockerBranch,
);
export const otherRun: BranchLeases.BranchLeaseHolder = {
  run: RunId.make("run-other"),
  workItem: WorkItemId.make("issue:demo:#1460"),
};

export const ownPullRequest = (over: Partial<OpenPullRequest> = {}): OpenPullRequest => ({
  number: 1490,
  headBranch: runBranch,
  baseBranch: "main",
  draft: false,
  author: "cogwork",
  byConnectedAccount: true,
  trustedAuthor: true,
  closingIssueNumbers: [],
  sameRepositoryHead: true,
  stack: null,
  ...over,
});

const stackRefused = new IssueTrackerError({
  reason: "unavailable",
  retryable: false,
  message: "GitHub refused the stack",
});

export const rateLimited = new IssueTrackerError({
  reason: "rate-limited",
  message: "GitHub rate limit exceeded; resuming after 1970-01-01T00:10:00.000Z",
  retryAfterMillis: 600_000,
  writeMayHaveCommitted: false,
});

interface Scenario {
  readonly item?: TrackerItem;
  readonly branch?: string;
  readonly open?: ReadonlyArray<OpenPullRequest>;
  readonly blockers?: ReadonlyArray<string>;
  readonly stackedOn?: StackedOn;
  readonly remoteBranches?: ReadonlyArray<string>;
  readonly divergence?: BranchDivergence;
  readonly divergenceByBase?: Readonly<Record<string, BranchDivergence>>;
  readonly stackFailsOnce?: boolean;
  readonly pushFailsOnce?: GitError;
  readonly forcePushFailure?: GitError;
  readonly openFailure?: IssueTrackerError;
  readonly openGate?: {
    readonly opening: Deferred.Deferred<void>;
    readonly release: Deferred.Deferred<void>;
  };
}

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

const resolvedOf = (pull: OpenPullRequest): ResolvedPullRequest => ({
  number: pull.number,
  url: urlOf(pull.number),
  headBranch: pull.headBranch,
  baseBranch: pull.baseBranch,
});

const stackTop = (open: ReadonlyArray<OpenPullRequest>, stack: number) =>
  open.filter((pull) => pull.stack?.number === stack).length;

const inStack = (stack: number, position: number, size: number) => ({ number: stack, position, size });

function stackAfterWrite(
  pull: OpenPullRequest,
  write: { readonly below: number; readonly upper: number; readonly stack: number; readonly size: number },
) {
  if (pull.number === write.upper) return inStack(write.stack, write.size, write.size);
  if (pull.number === write.below && pull.stack === null) return inStack(write.stack, 1, write.size);
  if (pull.stack?.number === write.stack) return { ...pull.stack, size: write.size };
  return pull.stack;
}

const stacked = (open: ReadonlyArray<OpenPullRequest>, below: number, upper: number) => {
  const lower = open.find(({ number }) => number === below)?.stack ?? null;
  const stack = lower?.number ?? 99;
  const size = lower === null ? 2 : stackTop(open, stack) + 1;
  return open.map((pull) => ({ ...pull, stack: stackAfterWrite(pull, { below, upper, stack, size }) }));
};

const githubRefusal = (open: ReadonlyArray<OpenPullRequest>, below: number, upper: number) => {
  const lower = open.find(({ number }) => number === below)?.stack;
  const pull = open.find(({ number }) => number === upper);
  return [
    {
      refused: pull?.stack != null,
      message: `Pull request #${upper} is already in stack ${pull?.stack?.number}`,
    },
    {
      refused: lower != null && lower.position !== lower.size,
      message: `Pull request #${below} is not the top of its stack`,
    },
  ].find(({ refused }) => refused)?.message;
};

const findResolved = (pulls: ReadonlyArray<OpenPullRequest>, item: WorkItemRef, branch: string) =>
  WorkItemRef.guards.PullRequest(item)
    ? pulls.find(({ number }) => number === item.number)
    : pulls.find(({ headBranch }) => headBranch === branch);

export const publicationTools = Effect.fn("test.publicationTools")(function* (scenario: Scenario) {
  const recorder = yield* WorktreeRecorder;
  const open = yield* Ref.make<ReadonlyArray<OpenPullRequest>>(scenario.open ?? []);
  const writes = yield* Ref.make<ReadonlyArray<string>>([]);
  const comments = yield* Ref.make<ReadonlyArray<string>>([]);
  const leaseProbes = yield* Ref.make<ReadonlyArray<string>>([]);
  const stackCalls = yield* Ref.make(0);
  const pushFails = yield* Ref.make(scenario.pushFailsOnce);
  const leases = yield* BranchLeases.make;
  const write = (entry: string) => Ref.update(writes, (current) => [...current, entry]);
  const git = fakeGit(recorder, {
    divergence: scenario.divergence ?? ahead,
    divergenceByBase: scenario.divergenceByBase,
    remoteBranches: scenario.remoteBranches ?? ["main", blockerBranch, siblingBranch],
    mergeBaseByBase: { main: "cut-main", [blockerBranch]: "cut-blocker", [siblingBranch]: "cut-sibling" },
  });
  const pushBranch = (push: BranchPush) =>
    Ref.getAndSet(pushFails, undefined).pipe(
      Effect.flatMap((failure) => (failure ? Effect.fail(failure) : git.pushBranch(push))),
    );
  const forcePushBranch = (push: BranchPush) =>
    scenario.forcePushFailure ? Effect.fail(scenario.forcePushFailure) : git.forcePushBranch(push);
  const probeLease = (branch: string) =>
    leases.take({ workspace: workspace.config.id, branch: BranchName.make(branch) }, otherRun).pipe(
      Effect.scoped,
      Effect.match({ onSuccess: () => "free", onFailure: BranchLeases.busyReason }),
      Effect.flatMap((probe) => Ref.update(leaseProbes, (current) => [...current, probe])),
    );
  const pullOf = (number: number) =>
    Ref.get(open).pipe(Effect.map((pulls) => pulls.find((pull) => pull.number === number) ?? null));
  const sourceControl = {
    ...emptySourceControl,
    openPullRequests: () => (scenario.openFailure ? Effect.fail(scenario.openFailure) : Ref.get(open)),
    resolvePullRequest: (_selected, item) =>
      Ref.get(open).pipe(
        Effect.map((pulls) => findResolved(pulls, item, scenario.branch ?? runBranch)),
        Effect.map((found) => (found ? resolvedOf(found) : null)),
      ),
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
    changePullRequestBase: (_selected, number, base) =>
      write(`base #${number} ${base}`).pipe(
        Effect.andThen(
          Ref.update(open, (pulls) =>
            pulls.map((pull) => (pull.number === number ? { ...pull, baseBranch: base } : pull)),
          ),
        ),
      ),
    stackPullRequest: (_selected, below, pullRequest) =>
      Effect.gen(function* () {
        const pull = yield* pullOf(pullRequest);
        if (pull) yield* probeLease(pull.headBranch);
        const calls = yield* Ref.updateAndGet(stackCalls, (count) => count + 1);
        if (scenario.stackFailsOnce && calls === 1) return yield* stackRefused;
        const current = yield* Ref.get(open);
        const upper = current.find(({ number }) => number === pullRequest)?.stack;
        const lower = current.find(({ number }) => number === below)?.stack;
        if (upper && isDirectlyAbove(upper, lower)) return upper.number;
        const refusal = githubRefusal(current, below, pullRequest);
        if (refusal)
          return yield* new IssueTrackerError({ reason: "unavailable", retryable: false, message: refusal });
        yield* write(`stack #${pullRequest} above #${below}`);
        const next = yield* Ref.updateAndGet(open, (pulls) => stacked(pulls, below, pullRequest));
        return next.find(({ number }) => number === pullRequest)?.stack?.number ?? 0;
      }),
    commentPullRequest: (selected, pullRequest, body, origin) =>
      Ref.update(comments, (current) => [...current, `#${pullRequest.number} ${body}`]).pipe(
        Effect.as(
          WorkflowActionArtifact.make({
            kind: "PullRequestUpdated",
            workspace: selected.config.id,
            issue: WorkItemId.make(`#${pullRequest.number}`),
            url: pullRequest.url,
            origin,
          }),
        ),
      ),
    openWorkflowPullRequest: (selected, input) =>
      waitAtGate(scenario.openGate).pipe(
        Effect.andThen(write(`open ${input.headBranch} on ${input.baseBranch}`)),
        Effect.andThen(
          Ref.update(open, (pulls) => [
            ...pulls,
            openPullRequestIn(1500, input.headBranch, null, input.baseBranch),
          ]),
        ),
        Effect.as(
          WorkflowActionArtifact.make({
            kind: "PullRequestOpened",
            workspace: selected.config.id,
            issue: WorkItemId.make("#1500"),
            url: urlOf(1500),
            origin: input.origin,
          }),
        ),
      ),
  } satisfies typeof emptySourceControl;
  const run = record("run-1445", 1, {
    branch: BranchName.make(scenario.branch ?? runBranch),
    operation: "implement",
  });
  const worktreeLayer = Layer.effect(Worktree.WorktreeManager, Worktree.make).pipe(
    Layer.provide(provide({ ...git, pushBranch, forcePushBranch }, fakeFs(recorder, {}))),
  );
  const build = yield* Effect.provide(
    EngineTools.make,
    Layer.mergeAll(
      worktreeLayer,
      Layer.mock(IssueTracker, { openBlockerIds: () => Effect.succeed(scenario.blockers ?? []) }),
      Layer.succeed(SourceControlProvider, sourceControl),
      Layer.succeed(BranchLeases.BranchLease, leases),
      coordinationWith(scenario.stackedOn ?? null),
    ),
  );
  const { tools } = yield* build(
    new Set(["publish-pull-request", "restack-pull-request", "verify-publication"]),
    [],
    { workspace, path: `/repo.worktrees/${runBranch}` },
    { run, admission: admissionOf(scenario.item ?? issue) },
  );
  return { tools, recorder, open, writes, comments, leases, leaseProbes };
}, Effect.provide(WorktreeRecorder.layer));

export const executorOf = (tools: ReadonlyArray<AnyTool>, name: string) => {
  const execute = tools.find((tool) => tool.name === name)?.execute;
  if (execute === undefined) return assert.fail(`${name} tool is missing a server executor`);
  return execute;
};

type ToolInput = typeof PublicationInput.Encoded | typeof RestackInput.Encoded;

export const callTool = (tools: ReadonlyArray<AnyTool>, name: string, input: ToolInput) =>
  Effect.promise(() => Promise.resolve(executorOf(tools, name)(input)));

export const callPublish = (tools: ReadonlyArray<AnyTool>, input: typeof PublicationInput.Encoded) =>
  callTool(tools, "publish-pull-request", input);

export const publishWith = Effect.fn("test.publishWith")(function* (
  scenario: Scenario,
  input: typeof PublicationInput.Encoded,
) {
  const { tools, recorder, writes } = yield* publicationTools(scenario);
  const result = yield* callPublish(tools, input);
  return {
    result,
    pushed: (yield* Ref.get(recorder.pushedBranches)).map(({ branch }) => branch),
    writes: yield* Ref.get(writes),
    artifacts: yield* (yield* WorkflowArtifactStore).all,
  };
});
