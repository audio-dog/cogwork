import {
  BranchName,
  type StackedOn,
  type TrackerItem,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  type WorkItemRef,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { Coordination } from "./coordination";
import type { GitError } from "./git";
import { IssueTracker } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import {
  failedAt,
  PublicationFailed,
  type Reached,
  reach,
  withFailureAsData,
} from "./pull-request-publication-failure";
import {
  belowOf,
  isDirectlyAbove,
  ownedOpenPullRequest,
  placeAbove,
  recordPublication,
  refuseStackedRetarget,
  retarget,
} from "./pull-request-publication-stack";
import {
  type OpenPullRequest,
  type PullRequestState,
  type ResolvedPullRequest,
  SourceControlProvider,
  type WorkflowPullRequestInput,
} from "./source-control";
import { blockerPullRequests } from "./stack-selection";
import { stackPullRequestOf } from "./tracker-trigger-source-stack";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { PullRequestReadiness, WorktreeManager } from "./worktree";
import { recordForPullRequest } from "./worktree-link-key";
import { branchBelongsToTicketSlug, ticketSlug } from "./worktree-naming";
import { baseBranchOf } from "./worktree-settings";

export const PublicationInput = Schema.Struct({
  title: Schema.optional(Schema.String),
  body: Schema.optional(Schema.String),
  base: Schema.optional(Schema.String),
  force: Schema.optional(Schema.Boolean),
});

type IssueItem = Extract<WorkItemRef, { readonly _tag: "Issue" }>;
type PullRequestItem = Extract<WorkItemRef, { readonly _tag: "PullRequest" }>;

export interface PublicationRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: TrackerItem;
  readonly branch: string;
  readonly origin: WorkflowActionOrigin;
}

interface PublicationTarget {
  readonly base: string;
  readonly below: number | null;
}

const openBelow = ({ headBranch }: PullRequestState, stackedOn: StackedOn) =>
  headBranch === stackedOn.headBranch
    ? Effect.succeed({ base: headBranch, below: stackedOn.pullRequest })
    : new PublicationFailed({
        step: "base",
        reason: `the pull request #${stackedOn.pullRequest} that the Work item is stacked on has head ${headBranch}, not the branch ${stackedOn.headBranch} that the Engine cut from`,
      });

const targetFromBelow = {
  open: openBelow,
  merged: ({ baseBranch }) => Effect.succeed({ base: baseBranch, below: null }),
  closed: (_state, { pullRequest }) =>
    new PublicationFailed({
      step: "base",
      reason: `the pull request #${pullRequest} that the Work item is stacked on is closed without a merge`,
    }),
} satisfies Record<
  PullRequestState["state"],
  (state: PullRequestState, stackedOn: StackedOn) => Effect.Effect<PublicationTarget, PublicationFailed>
>;

const correctTarget = Effect.fn("PullRequestPublication.correctTarget")(function* (
  workspace: RegisteredWorkspace,
  stackedOn: StackedOn | null,
) {
  if (stackedOn === null) return { base: baseBranchOf(workspace.config.worktrees), below: null };
  const below = yield* (yield* SourceControlProvider).pullRequestState(workspace, stackedOn.pullRequest);
  return yield* targetFromBelow[below.state](below, stackedOn);
});

const newPullRequestContent = ({ title = "", body }: typeof PublicationInput.Type) =>
  title.trim() === "" || body === undefined
    ? Effect.fail(
        new PublicationFailed({
          step: "input",
          reason: "a non-blank title and a body are required to open a pull request",
        }),
      )
    : Effect.succeed({ title, body });

export const pullRequestNumberOf = (artifact: WorkflowActionArtifact) =>
  Number(artifact.issue.replace(/^#/, ""));

interface PublicationCall<Item extends TrackerItem> extends PublicationRequest {
  readonly item: Item;
  readonly input: typeof PublicationInput.Type;
  readonly reached: Reached;
}

const forcePush = Effect.fn("PullRequestPublication.forcePush")(function* (
  call: PublicationCall<TrackerItem>,
) {
  const workspaceBaseBranch = baseBranchOf(call.workspace.config.worktrees);
  if (call.branch === workspaceBaseBranch) {
    return yield* new PublicationFailed({
      step: "push",
      reason: `the tool never force pushes the Workspace base branch ${workspaceBaseBranch}`,
    });
  }
  yield* (yield* WorktreeManager)
    .forcePushBranch(call.workspace, call.branch)
    .pipe(Effect.mapError(failedAt("push")));
  return true;
});

const pushWith = <A>(call: PublicationCall<TrackerItem>, plainPush: Effect.Effect<A, GitError>) =>
  call.input.force ? forcePush(call) : plainPush.pipe(Effect.mapError(failedAt("push")));

const push = Effect.fn("PullRequestPublication.push")(function* (call: PublicationCall<TrackerItem>) {
  yield* pushWith(call, (yield* WorktreeManager).pushBranch(call.workspace, call.branch));
  yield* reach(call.reached, "push");
});

const cutFromOf = Effect.fn("PullRequestPublication.cutFromOf")(function* (
  call: PublicationCall<TrackerItem>,
  base: string,
) {
  const position = yield* (yield* WorktreeManager)
    .branchPosition(call.workspace, call.branch, base, [])
    .pipe(Effect.mapError(failedAt("record")));
  return position.cutFrom;
});

const openAndRecord = Effect.fn("PullRequestPublication.openAndRecord")(function* (
  workspace: RegisteredWorkspace,
  input: WorkflowPullRequestInput,
) {
  const artifact = yield* (yield* SourceControlProvider)
    .openWorkflowPullRequest(workspace, input)
    .pipe(Effect.mapError(failedAt("open")));
  yield* (yield* WorkflowArtifactStore).record(artifact).pipe(Effect.mapError(failedAt("record")));
  return artifact;
}, Effect.uninterruptible);

const openPullRequest = Effect.fn("PullRequestPublication.open")(function* (
  call: PublicationCall<IssueItem>,
  base: string,
) {
  const { workspace, item, branch, origin } = call;
  const content = yield* newPullRequestContent(call.input);
  if (!branchBelongsToTicketSlug(branch, ticketSlug(item.id))) {
    return yield* new PublicationFailed({
      step: "push",
      reason: `branch ${branch} does not belong to ${item.id}, so the tool does not open a pull request from it`,
    });
  }
  const readiness = yield* (yield* WorktreeManager)
    .pullRequestReadiness(workspace, { id: item.id, title: "" }, branch, base)
    .pipe(Effect.mapError(failedAt("push")));
  if (PullRequestReadiness.$is("Declined")(readiness)) {
    return yield* new PublicationFailed({ step: "push", reason: readiness.reason });
  }
  yield* push(call);
  const artifact = yield* openAndRecord(workspace, {
    headBranch: branch,
    baseBranch: base,
    ...content,
    origin,
  });
  yield* reach(call.reached, "open");
  return { number: pullRequestNumberOf(artifact), url: artifact.url, created: true };
});

const ownPullRequestOnRunBranch = Effect.fn("PullRequestPublication.ownPullRequestOnRunBranch")(function* (
  existing: ResolvedPullRequest,
  open: ReadonlyArray<OpenPullRequest>,
  branch: string,
) {
  if (existing.headBranch !== branch) {
    return yield* new PublicationFailed({
      step: "find",
      reason: `the open pull request #${existing.number} has head ${existing.headBranch}, not this Run's branch ${branch}`,
    });
  }
  return yield* ownedOpenPullRequest(open, existing.number);
});

const blockerTopsOf = Effect.fn("PullRequestPublication.blockerTopsOf")(function* (
  call: PublicationCall<IssueItem>,
  open: ReadonlyArray<OpenPullRequest>,
) {
  const blockers = yield* (yield* IssueTracker)
    .openBlockerIds(call.workspace, call.item.id)
    .pipe(Effect.mapError(failedAt("base")));
  return blockerPullRequests(blockers, open.map(stackPullRequestOf)).tops;
});

const defaultBaseOf = Effect.fn("PullRequestPublication.defaultBaseOf")(function* (
  call: PublicationCall<IssueItem>,
  open: ReadonlyArray<OpenPullRequest>,
  own: OpenPullRequest | null,
) {
  const tops = yield* blockerTopsOf(call, open);
  const ownStack = own?.stack?.number;
  const isInBlockerStack = ownStack !== undefined && tops.some(({ stack }) => stack?.number === ownStack);
  if (own !== null && isInBlockerStack) return own.baseBranch;
  if (tops.length > 1) {
    return yield* new PublicationFailed({
      step: "base",
      reason: `the pull requests of the blockers are in ${tops.length} stacks, with tops ${tops.map(({ number }) => `#${number}`).join(", ")}: name the base`,
    });
  }
  return tops[0]?.headRef ?? baseBranchOf(call.workspace.config.worktrees);
});

const placeAndRecord = Effect.fn("PullRequestPublication.placeAndRecord")(function* (
  call: PublicationCall<TrackerItem>,
  pullRequest: { readonly number: number; readonly url: string; readonly created: boolean },
  own: OpenPullRequest | null,
  below: OpenPullRequest | undefined,
  base: string,
) {
  if (own !== null) yield* retarget(call.workspace, own, base, call.reached);
  const stack = yield* placeAbove(call.workspace, below, pullRequest.number, call.reached);
  const cutFrom = yield* cutFromOf(call, base);
  yield* recordPublication(call, pullRequest, { base, stack, cutFrom }, call.reached);
  return { status: "published" as const, ...pullRequest, base, stack };
});

const openPullRequestsFor = Effect.fn("PullRequestPublication.openPullRequestsFor")(function* (
  workspace: RegisteredWorkspace,
) {
  return yield* (yield* SourceControlProvider)
    .openPullRequests(workspace)
    .pipe(Effect.mapError(failedAt("find")));
});

const publishIssue = Effect.fn("PullRequestPublication.publishIssue")(function* (
  call: PublicationCall<IssueItem>,
) {
  const open = yield* openPullRequestsFor(call.workspace);
  const existing = yield* (yield* SourceControlProvider)
    .resolvePullRequest(call.workspace, call.item)
    .pipe(Effect.mapError(failedAt("find")));
  const owned =
    existing === null
      ? null
      : { resolved: existing, pull: yield* ownPullRequestOnRunBranch(existing, open, call.branch) };
  const base = call.input.base ?? (yield* defaultBaseOf(call, open, owned?.pull ?? null));
  const below = yield* belowOf(call.workspace, base, open);
  if (owned === null) {
    return yield* placeAndRecord(call, yield* openPullRequest(call, base), null, below, base);
  }
  yield* refuseStackedRetarget(owned.pull, base);
  yield* push(call);
  return yield* placeAndRecord(
    call,
    { number: owned.resolved.number, url: owned.resolved.url, created: false },
    owned.pull,
    below,
    base,
  );
});

const pushIfAheadAndRecord = Effect.fn("PullRequestPublication.pushIfAheadAndRecord")(function* (
  call: PublicationCall<PullRequestItem>,
  pullRequest: ResolvedPullRequest,
) {
  const { workspace, branch, origin } = call;
  const pushed = yield* pushWith(call, (yield* WorktreeManager).pushBranchIfAhead(workspace, branch));
  if (!pushed) return;
  yield* reach(call.reached, "push");
  const artifact = yield* (yield* SourceControlProvider)
    .recordPullRequestPush(workspace, pullRequest, origin)
    .pipe(Effect.mapError(failedAt("record")));
  yield* (yield* WorkflowArtifactStore).record(artifact).pipe(Effect.mapError(failedAt("record")));
}, Effect.uninterruptible);

const pullRequestOnRunBranch = Effect.fn("PullRequestPublication.pullRequestOnRunBranch")(function* (
  workspace: RegisteredWorkspace,
  item: PullRequestItem,
  branch: string,
) {
  const found = yield* (yield* SourceControlProvider).resolvePullRequest(workspace, item);
  if (found === null) {
    return yield* new PublicationFailed({
      step: "find",
      reason: `pull request #${item.number} is closed or not found`,
    });
  }
  if (found.headBranch !== branch) {
    return yield* new PublicationFailed({
      step: "find",
      reason: `pull request #${item.number} has head ${found.headBranch}, not this Run's branch ${branch}`,
    });
  }
  return found;
});

const publishPullRequestItem = Effect.fn("PullRequestPublication.publishPullRequestItem")(function* (
  call: PublicationCall<PullRequestItem>,
) {
  const existing = yield* pullRequestOnRunBranch(call.workspace, call.item, call.branch).pipe(
    Effect.catchTag("IssueTrackerError", (error) => Effect.fail(failedAt("find")(error))),
  );
  const open = yield* openPullRequestsFor(call.workspace);
  const own = yield* ownedOpenPullRequest(open, existing.number);
  const base = call.input.base ?? own.baseBranch;
  const below = yield* belowOf(call.workspace, base, open);
  yield* refuseStackedRetarget(own, base);
  yield* pushIfAheadAndRecord(call, existing);
  return yield* placeAndRecord(
    call,
    { number: existing.number, url: existing.url, created: false },
    own,
    below,
    base,
  );
});

export const publish = (request: PublicationRequest, encodedInput: typeof PublicationInput.Encoded) =>
  withFailureAsData((reached) =>
    Effect.gen(function* () {
      const input = yield* Schema.decodeEffect(PublicationInput)(encodedInput).pipe(
        Effect.mapError(failedAt("input")),
      );
      const { item } = request;
      if (Predicate.isTagged(item, "PullRequest")) {
        return yield* publishPullRequestItem({ ...request, item, input, reached });
      }
      return yield* publishIssue({ ...request, item, input, reached });
    }),
  ).pipe(Effect.withSpan("PullRequestPublication.publish"));

export type PublicationResult = Effect.Success<ReturnType<typeof publish>>;

export interface VerificationRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: IssueItem;
  readonly branch: string;
  readonly stackedOn: StackedOn | null;
}

const mismatchOf = (request: VerificationRequest, base: string, pullRequest: ResolvedPullRequest) =>
  [
    { field: "head", found: pullRequest.headBranch, expected: request.branch },
    { field: "base", found: pullRequest.baseBranch, expected: base },
  ].find(({ found, expected }) => found !== expected);

const missingStackEntry = Effect.fn("PullRequestPublication.missingStackEntry")(function* (
  workspace: RegisteredWorkspace,
  below: number,
  pullRequest: number,
) {
  const open = yield* (yield* SourceControlProvider).openPullRequests(workspace);
  const stackOf = (number: number) => open.find((candidate) => candidate.number === number)?.stack;
  return isDirectlyAbove(stackOf(pullRequest), stackOf(below))
    ? null
    : `the Work item's open pull request #${pullRequest} is not directly above pull request #${below} in a stack`;
});

export const verify = Effect.fn("PullRequestPublication.verify")(
  function* (request: VerificationRequest) {
    const target = yield* correctTarget(request.workspace, request.stackedOn);
    const existing = yield* (yield* SourceControlProvider).resolvePullRequest(
      request.workspace,
      request.item,
    );
    const missing = `the Work item has no open pull request for branch ${request.branch} on base ${target.base}`;
    if (existing === null) return missing;
    const mismatch = mismatchOf(request, target.base, existing);
    if (mismatch)
      return `${missing}: its open pull request #${existing.number} has ${mismatch.field} ${mismatch.found}`;
    return target.below === null
      ? null
      : yield* missingStackEntry(request.workspace, target.below, existing.number);
  },
  Effect.catchTag("PublicationFailed", ({ reason }) => Exit.succeed(reason)),
);

export interface PullRequestVerificationRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: PullRequestItem;
  readonly branch: string;
}

const hasUnpushedCommit = Effect.fn("PullRequestPublication.hasUnpushedCommit")(function* (
  workspace: RegisteredWorkspace,
  branch: string,
) {
  const local = yield* (yield* WorktreeManager).itemBranch(workspace, BranchName.make(branch));
  return (local?.unpushedCommits ?? 0) > 0;
});

const stackedOnByLinkKey = Effect.fn("PullRequestPublication.stackedOnByLinkKey")(function* (
  workspace: RegisteredWorkspace,
  pullRequest: ResolvedPullRequest,
) {
  const open = yield* (yield* SourceControlProvider).openPullRequests(workspace);
  const records = yield* (yield* Coordination).stackedOnIn(workspace.config.id);
  return recordForPullRequest(records, open, pullRequest)?.stackedOn ?? null;
});

const baseMismatchAgainst = Effect.fn("PullRequestPublication.baseMismatchAgainst")(function* (
  workspace: RegisteredWorkspace,
  pullRequest: ResolvedPullRequest,
  stackedOn: StackedOn,
) {
  const { base } = yield* correctTarget(workspace, stackedOn);
  return pullRequest.baseBranch === base
    ? null
    : `pull request #${pullRequest.number} has base ${pullRequest.baseBranch}, but the expected base is ${base}`;
});

const baseMismatch = Effect.fn("PullRequestPublication.baseMismatch")(function* (
  workspace: RegisteredWorkspace,
  pullRequest: ResolvedPullRequest,
) {
  const stackedOn = yield* stackedOnByLinkKey(workspace, pullRequest);
  return stackedOn === null ? null : yield* baseMismatchAgainst(workspace, pullRequest, stackedOn);
});

export const verifyPullRequest = Effect.fn("PullRequestPublication.verifyPullRequest")(
  function* (request: PullRequestVerificationRequest) {
    const { workspace, item, branch } = request;
    const pullRequest = yield* pullRequestOnRunBranch(workspace, item, branch);
    if (yield* hasUnpushedCommit(workspace, branch)) {
      return `branch ${branch} has a commit that is not pushed to pull request #${item.number}`;
    }
    return yield* baseMismatch(workspace, pullRequest);
  },
  Effect.catchTag("PublicationFailed", ({ reason }) => Exit.succeed(reason)),
);
