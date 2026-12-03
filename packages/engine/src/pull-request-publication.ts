import type { WorkflowActionArtifact, WorkflowActionOrigin, WorkItemRef } from "@cogwork/contracts";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type { RegisteredWorkspace } from "./projector";
import {
  type ResolvedPullRequest,
  SourceControlProvider,
  type WorkflowPullRequestInput,
} from "./source-control";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { PullRequestReadiness, WorktreeManager } from "./worktree";
import { branchBelongsToTicketSlug, ticketSlug } from "./worktree-naming";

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

type PublicationStep = "input" | "find" | "push" | "open" | "record";

class PublicationFailed extends Data.TaggedError("PublicationFailed")<{
  readonly step: PublicationStep;
  readonly reason: string;
}> {}

const failedAt = (step: PublicationStep) => (error: { readonly message: string }) =>
  new PublicationFailed({ step, reason: error.message });

const published = (
  pullRequest: { readonly number: number; readonly url: string; readonly base: string },
  created: boolean,
) => ({ status: "published" as const, ...pullRequest, created });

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
    .pullRequestReadiness(workspace, { id: item.id, title: "" }, branch)
    .pipe(Effect.mapError(failedAt("push")));
  if (PullRequestReadiness.$is("Declined")(readiness)) {
    return yield* new PublicationFailed({ step: "push", reason: readiness.reason });
  }
  yield* push(workspace, branch);
  const base = readiness.baseBranch;
  const artifact = yield* openAndRecord(workspace, {
    headBranch: branch,
    baseBranch: base,
    ...content,
    origin,
  });
  return published({ number: pullRequestNumberOf(artifact), url: artifact.url, base }, true);
});

const pushToOpenPullRequest = Effect.fn("PullRequestPublication.pushToOpen")(function* (
  request: PublicationRequest,
  existing: ResolvedPullRequest,
) {
  if (existing.headBranch !== request.branch) {
    return yield* new PublicationFailed({
      step: "find",
      reason: `the open pull request #${existing.number} has head ${existing.headBranch}, not this Run's branch ${request.branch}`,
    });
  }
  yield* push(request.workspace, request.branch);
  return published({ number: existing.number, url: existing.url, base: existing.baseBranch }, false);
});

export const publish = Effect.fn("PullRequestPublication.publish")(
  function* (request: PublicationRequest, encodedInput: typeof PublicationInput.Encoded) {
    const input = yield* Schema.decodeEffect(PublicationInput)(encodedInput).pipe(
      Effect.mapError(failedAt("input")),
    );
    const existing = yield* (yield* SourceControlProvider)
      .resolvePullRequest(request.workspace, request.item)
      .pipe(Effect.mapError(failedAt("find")));
    if (existing === null) return yield* openPullRequest(request, input);
    return yield* pushToOpenPullRequest(request, existing);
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
  readonly base: string;
}

const mismatchOf = (request: VerificationRequest, pullRequest: ResolvedPullRequest) =>
  [
    { field: "head", found: pullRequest.headBranch, expected: request.branch },
    { field: "base", found: pullRequest.baseBranch, expected: request.base },
  ].find(({ found, expected }) => found !== expected);

export const verify = Effect.fn("PullRequestPublication.verify")(function* (request: VerificationRequest) {
  const existing = yield* (yield* SourceControlProvider).resolvePullRequest(request.workspace, request.item);
  const missing = `the Work item has no open pull request for branch ${request.branch} on base ${request.base}`;
  if (existing === null) return missing;
  const mismatch = mismatchOf(request, existing);
  return mismatch
    ? `${missing}: its open pull request #${existing.number} has ${mismatch.field} ${mismatch.found}`
    : null;
});
