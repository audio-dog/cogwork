import {
  BranchName,
  type StackedOn,
  type TrackerItem,
  type WorkflowActionArtifact,
  type WorkflowActionOrigin,
  type WorkItemRef,
} from "@cogwork/contracts";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { Coordination } from "./coordination";
import type { RegisteredWorkspace } from "./projector";
import {
  type PullRequestStack,
  type PullRequestState,
  type ResolvedPullRequest,
  SourceControlProvider,
  type WorkflowPullRequestInput,
} from "./source-control";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { PullRequestReadiness, WorktreeManager } from "./worktree";
import { pullMatchesLinkKey } from "./worktree-link-key";
import { branchBelongsToTicketSlug, ticketSlug } from "./worktree-naming";
import { baseBranchOf } from "./worktree-settings";

export const PublicationInput = Schema.Struct({
  title: Schema.optional(Schema.String),
  body: Schema.optional(Schema.String),
});

type IssueItem = Extract<WorkItemRef, { readonly _tag: "Issue" }>;
type PullRequestItem = Extract<WorkItemRef, { readonly _tag: "PullRequest" }>;

export interface PublicationRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: TrackerItem;
  readonly branch: string;
  readonly origin: WorkflowActionOrigin;
}

type PublicationRequestFor<Item extends TrackerItem> = PublicationRequest & { readonly item: Item };

type PublicationStep = "input" | "base" | "find" | "push" | "open" | "record" | "stack";

class PublicationFailed extends Data.TaggedError("PublicationFailed")<{
  readonly step: PublicationStep;
  readonly reason: string;
}> {}

const failedAt = (step: PublicationStep) => (error: { readonly message: string }) =>
  new PublicationFailed({ step, reason: error.message });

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

const push = Effect.fn("PullRequestPublication.push")(function* (
  workspace: RegisteredWorkspace,
  branch: string,
) {
  const worktrees = yield* WorktreeManager;
  yield* worktrees.pushBranch(workspace, branch).pipe(Effect.mapError(failedAt("push")));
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
  request: PublicationRequestFor<IssueItem>,
  input: typeof PublicationInput.Type,
  base: string,
) {
  const { workspace, item, branch, origin } = request;
  const content = yield* newPullRequestContent(input);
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
  yield* push(workspace, branch);
  const artifact = yield* openAndRecord(workspace, {
    headBranch: branch,
    baseBranch: base,
    ...content,
    origin,
  });
  return { number: pullRequestNumberOf(artifact), url: artifact.url, base, created: true };
});

const pushToOpenPullRequest = Effect.fn("PullRequestPublication.pushToOpen")(function* (
  request: PublicationRequestFor<IssueItem>,
  existing: ResolvedPullRequest,
  base: string,
) {
  if (existing.headBranch !== request.branch) {
    return yield* new PublicationFailed({
      step: "find",
      reason: `the open pull request #${existing.number} has head ${existing.headBranch}, not this Run's branch ${request.branch}`,
    });
  }
  if (existing.baseBranch !== base) {
    return yield* new PublicationFailed({
      step: "base",
      reason: `the open pull request #${existing.number} has base ${existing.baseBranch}, but the expected base is ${base}`,
    });
  }
  yield* push(request.workspace, request.branch);
  return { number: existing.number, url: existing.url, base, created: false };
});

const stackAbove = Effect.fn("PullRequestPublication.stackAbove")(function* (
  workspace: RegisteredWorkspace,
  below: number,
  pullRequest: number,
) {
  return yield* (yield* SourceControlProvider)
    .stackPullRequest(workspace, below, pullRequest)
    .pipe(Effect.mapError(failedAt("stack")));
});

const stackedOnOf = Effect.fn("PullRequestPublication.stackedOnOf")(function* (item: IssueItem) {
  const view = yield* (yield* Coordination).read(item).pipe(Effect.mapError(failedAt("base")));
  return view.stackedOn;
});

const publishIssue = Effect.fn("PullRequestPublication.publishIssue")(function* (
  request: PublicationRequestFor<IssueItem>,
  input: typeof PublicationInput.Type,
) {
  const target = yield* correctTarget(request.workspace, yield* stackedOnOf(request.item)).pipe(
    Effect.catchTag("IssueTrackerError", (error) => Effect.fail(failedAt("base")(error))),
  );
  const existing = yield* (yield* SourceControlProvider)
    .resolvePullRequest(request.workspace, request.item)
    .pipe(Effect.mapError(failedAt("find")));
  const pullRequest =
    existing === null
      ? yield* openPullRequest(request, input, target.base)
      : yield* pushToOpenPullRequest(request, existing, target.base);
  const stack =
    target.below === null ? null : yield* stackAbove(request.workspace, target.below, pullRequest.number);
  return { ...pullRequest, stack };
});

const pushAndRecord = Effect.fn("PullRequestPublication.pushAndRecord")(function* (
  request: PublicationRequestFor<PullRequestItem>,
  pullRequest: ResolvedPullRequest,
) {
  const { workspace, branch, origin } = request;
  const pushed = yield* (yield* WorktreeManager)
    .pushBranchIfAhead(workspace, branch)
    .pipe(Effect.mapError(failedAt("push")));
  if (!pushed) return;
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
  request: PublicationRequestFor<PullRequestItem>,
) {
  const existing = yield* pullRequestOnRunBranch(request.workspace, request.item, request.branch).pipe(
    Effect.catchTag("IssueTrackerError", (error) => Effect.fail(failedAt("find")(error))),
  );
  yield* pushAndRecord(request, existing);
  return {
    number: existing.number,
    url: existing.url,
    base: existing.baseBranch,
    created: false,
    stack: null,
  };
});

export const publish = Effect.fn("PullRequestPublication.publish")(
  function* (request: PublicationRequest, encodedInput: typeof PublicationInput.Encoded) {
    const input = yield* Schema.decodeEffect(PublicationInput)(encodedInput).pipe(
      Effect.mapError(failedAt("input")),
    );
    const { item } = request;
    const published = Predicate.isTagged(item, "PullRequest")
      ? yield* publishPullRequestItem({ ...request, item })
      : yield* publishIssue({ ...request, item }, input);
    return { status: "published" as const, ...published };
  },
  Effect.catchTag("PublicationFailed", ({ step, reason }) =>
    Effect.succeed({ status: "failed" as const, step, reason }),
  ),
);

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

const isDirectlyAbove = (
  upper: PullRequestStack | null | undefined,
  lower: PullRequestStack | null | undefined,
) => upper != null && lower != null && upper.number === lower.number && upper.position === lower.position + 1;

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
  const closingIssueNumbers =
    open.find(({ number }) => number === pullRequest.number)?.closingIssueNumbers ?? [];
  const linkKeyPull = { headRef: pullRequest.headBranch, closingIssueNumbers };
  const records = yield* (yield* Coordination).stackedOnIn(workspace.config.id);
  const record = records.find(
    ({ item }) => Predicate.isTagged(item, "Issue") && pullMatchesLinkKey(item.id, linkKeyPull),
  );
  return record?.stackedOn ?? null;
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
