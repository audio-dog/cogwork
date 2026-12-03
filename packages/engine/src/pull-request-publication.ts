import type {
  StackedOn,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { Coordination } from "./coordination";
import type { RegisteredWorkspace } from "./projector";
import {
  type PullRequestState,
  type ResolvedPullRequest,
  SourceControlProvider,
  type WorkflowPullRequestInput,
} from "./source-control";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { PullRequestReadiness, WorktreeManager } from "./worktree";
import { branchBelongsToTicketSlug, ticketSlug } from "./worktree-naming";
import { baseBranchOf } from "./worktree-settings";

export const PublicationInput = Schema.Struct({
  title: Schema.optional(Schema.String),
  body: Schema.optional(Schema.String),
});

export interface PublicationRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: Extract<WorkItemRef, { readonly _tag: "Issue" }>;
  readonly branch: string;
  readonly origin: WorkflowActionOrigin;
}

type PublicationStep = "input" | "base" | "find" | "push" | "open" | "record" | "stack";

class PublicationFailed extends Data.TaggedError("PublicationFailed")<{
  readonly step: PublicationStep;
  readonly reason: string;
}> {}

const failedAt = (step: PublicationStep) => (error: { readonly message: string }) =>
  new PublicationFailed({ step, reason: error.message });

interface PublishedPullRequest {
  readonly number: number;
  readonly url: string;
  readonly base: string;
  readonly created: boolean;
}

interface PublicationTarget {
  readonly base: string;
  readonly below: number | null;
}

const targetFromBelow = {
  open: ({ headBranch }, below) => Effect.succeed({ base: headBranch, below }),
  merged: ({ baseBranch }) => Effect.succeed({ base: baseBranch, below: null }),
  closed: (_state, below) =>
    new PublicationFailed({
      step: "base",
      reason: `the pull request #${below} that the Work item is stacked on is closed without a merge`,
    }),
} satisfies Record<
  PullRequestState["state"],
  (state: PullRequestState, below: number) => Effect.Effect<PublicationTarget, PublicationFailed>
>;

const correctTarget = Effect.fn("PullRequestPublication.correctTarget")(function* (
  workspace: RegisteredWorkspace,
  stackedOn: StackedOn | null,
) {
  if (stackedOn === null) return { base: baseBranchOf(workspace.config.worktrees), below: null };
  const below = yield* (yield* SourceControlProvider).pullRequestState(workspace, stackedOn.pullRequest);
  return yield* targetFromBelow[below.state](below, stackedOn.pullRequest);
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

const pullRequestNumberOf = (artifact: WorkflowActionArtifact) => Number(artifact.issue.replace(/^#/, ""));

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
  request: PublicationRequest,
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
  request: PublicationRequest,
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
  below: number | null,
  pullRequest: number,
) {
  if (below === null) return null;
  return yield* (yield* SourceControlProvider)
    .stackPullRequest(workspace, below, pullRequest)
    .pipe(Effect.mapError(failedAt("stack")));
});

const stackedOnOf = Effect.fn("PullRequestPublication.stackedOnOf")(function* (
  item: PublicationRequest["item"],
) {
  const view = yield* (yield* Coordination).read(item).pipe(Effect.mapError(failedAt("base")));
  return view.stackedOn;
});

export const publish = Effect.fn("PullRequestPublication.publish")(
  function* (request: PublicationRequest, rawInput: unknown) {
    const input = yield* Schema.decodeUnknownEffect(PublicationInput)(rawInput).pipe(
      Effect.mapError(failedAt("input")),
    );
    const target = yield* correctTarget(request.workspace, yield* stackedOnOf(request.item)).pipe(
      Effect.catchTag("IssueTrackerError", (error) => Effect.fail(failedAt("base")(error))),
    );
    const existing = yield* (yield* SourceControlProvider)
      .resolvePullRequest(request.workspace, request.item)
      .pipe(Effect.mapError(failedAt("find")));
    const pullRequest: PublishedPullRequest =
      existing === null
        ? yield* openPullRequest(request, input, target.base)
        : yield* pushToOpenPullRequest(request, existing, target.base);
    const stack = yield* stackAbove(request.workspace, target.below, pullRequest.number);
    return { status: "published" as const, ...pullRequest, stack };
  },
  Effect.catchTag("PublicationFailed", ({ step, reason }) =>
    Effect.succeed({ status: "failed" as const, step, reason }),
  ),
);

export type PublicationResult = Effect.Success<ReturnType<typeof publish>>;

export interface VerificationRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: Extract<WorkItemRef, { readonly _tag: "Issue" }>;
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
  below: number | null,
  pullRequest: number,
) {
  if (below === null) return null;
  const open = yield* (yield* SourceControlProvider).openPullRequests(workspace);
  const stackOf = (number: number) => open.find((candidate) => candidate.number === number)?.stack?.number;
  const stack = stackOf(pullRequest);
  const inStackOfBelow = stack !== undefined && stack === stackOf(below);
  return inStackOfBelow
    ? null
    : `the Work item's open pull request #${pullRequest} is not in the stack of pull request #${below} below it`;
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
    return yield* missingStackEntry(request.workspace, target.below, existing.number);
  },
  Effect.catchTag("PublicationFailed", ({ reason }) => Effect.succeed(reason)),
);
