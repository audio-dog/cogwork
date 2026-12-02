import type { WorkflowActionArtifact, WorkflowActionOrigin, WorkItemRef } from "@cogwork/contracts";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type { RegisteredWorkspace } from "./projector";
import { SourceControlProvider } from "./source-control";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { PullRequestReadiness, WorktreeManager } from "./worktree";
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

const openPullRequest = Effect.fn("PullRequestPublication.open")(function* (
  request: PublicationRequest,
  input: typeof PublicationInput.Type,
) {
  const { workspace, item, branch, origin } = request;
  const content = yield* newPullRequestContent(input);
  const readiness = yield* (yield* WorktreeManager)
    .pullRequestReadiness(workspace, { id: item.id, title: "" }, branch)
    .pipe(Effect.mapError(failedAt("push")));
  if (PullRequestReadiness.$is("Declined")(readiness)) {
    return yield* new PublicationFailed({ step: "push", reason: readiness.reason });
  }
  yield* push(workspace, branch);
  const base = baseBranchOf(workspace.config.worktrees);
  const artifact = yield* (yield* SourceControlProvider)
    .openWorkflowPullRequest(workspace, { headBranch: branch, baseBranch: base, ...content, origin })
    .pipe(Effect.mapError(failedAt("open")));
  yield* (yield* WorkflowArtifactStore).record(artifact).pipe(Effect.mapError(failedAt("record")));
  return published({ number: pullRequestNumberOf(artifact), url: artifact.url, base }, true);
});

export const publish = Effect.fn("PullRequestPublication.publish")(
  function* (request: PublicationRequest, rawInput: unknown) {
    const input = yield* Schema.decodeUnknownEffect(PublicationInput)(rawInput).pipe(
      Effect.mapError(failedAt("input")),
    );
    const existing = yield* (yield* SourceControlProvider)
      .resolvePullRequest(request.workspace, request.item)
      .pipe(Effect.mapError(failedAt("find")));
    if (existing === null) return yield* openPullRequest(request, input);
    yield* push(request.workspace, request.branch);
    return published({ number: existing.number, url: existing.url, base: existing.baseBranch }, false);
  },
  Effect.catchTag("PublicationFailed", ({ step, reason }) =>
    Effect.succeed({ status: "failed" as const, step, reason }),
  ),
);

export type PublicationResult = Effect.Success<ReturnType<typeof publish>>;
