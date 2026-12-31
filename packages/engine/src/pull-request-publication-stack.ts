import {
  type StackPublication,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  WorkItemId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import { baseBranchOf } from "./git/worktree-settings";
import type { RegisteredWorkspace } from "./projects/projector";
import { failedAt, PublicationFailed, type Reached, reach } from "./pull-request-publication-failure";
import { type OpenPullRequest, type PullRequestStack, SourceControlProvider } from "./source-control";
import { WorkflowArtifactStore } from "./workflow-artifact-store";

export const openedByAnotherPerson = (pull: OpenPullRequest, action: string) =>
  new PublicationFailed({
    step: "author",
    reason: `pull request #${pull.number} was opened by ${pull.author}, not by the connected account, so the tool ${action}`,
  });

export const ownedOpenPullRequest = Effect.fn("PullRequestPublication.ownedOpenPullRequest")(function* (
  open: ReadonlyArray<OpenPullRequest>,
  number: number,
) {
  const pull = open.find((candidate) => candidate.number === number);
  if (pull === undefined) {
    return yield* new PublicationFailed({ step: "find", reason: `pull request #${number} is not open` });
  }
  if (!pull.byConnectedAccount) return yield* openedByAnotherPerson(pull, "changes nothing on it");
  return pull;
});

export const belowOf = Effect.fn("PullRequestPublication.belowOf")(function* (
  workspace: RegisteredWorkspace,
  base: string,
  open: ReadonlyArray<OpenPullRequest>,
) {
  const workspaceBaseBranch = baseBranchOf(workspace.config.worktrees);
  const below = open.find((pull) => pull.headBranch === base && pull.sameRepositoryHead);
  if (below !== undefined || base === workspaceBaseBranch) return below;
  return yield* new PublicationFailed({
    step: "base",
    reason: `no open pull request has head ${base}: name the Workspace base branch ${workspaceBaseBranch} or the head branch of an open pull request`,
  });
});

export const isDirectlyAbove = (
  upper: PullRequestStack | null | undefined,
  lower: PullRequestStack | null | undefined,
) => upper != null && lower != null && upper.number === lower.number && upper.position === lower.position + 1;

export const refuseStackedRetarget = (pull: OpenPullRequest, base: string) =>
  pull.stack === null || pull.baseBranch === base
    ? Effect.void
    : Effect.fail(
        new PublicationFailed({
          step: "stack",
          reason: `pull request #${pull.number} is in stack ${pull.stack.number} on base ${pull.baseBranch}, and GitHub changes the base of a pull request only outside a stack: call restack-pull-request to move it`,
        }),
      );

export const retarget = Effect.fn("PullRequestPublication.retarget")(function* (
  workspace: RegisteredWorkspace,
  pull: OpenPullRequest,
  base: string,
  reached: Reached,
) {
  if (pull.baseBranch === base) return;
  yield* (yield* SourceControlProvider)
    .changePullRequestBase(workspace, pull.number, base)
    .pipe(Effect.mapError(failedAt("retarget")));
  yield* reach(reached, "retarget");
});

export const unstack = Effect.fn("PullRequestPublication.unstack")(function* (
  workspace: RegisteredWorkspace,
  stack: PullRequestStack | null,
  reached: Reached,
) {
  if (stack === null) return;
  yield* (yield* SourceControlProvider)
    .unstack(workspace, stack.number)
    .pipe(Effect.mapError(failedAt("unstack")));
  yield* reach(reached, "unstack");
});

const stackLine = Effect.fn("PullRequestPublication.stackLine")(function* (
  workspace: RegisteredWorkspace,
  below: OpenPullRequest | undefined,
  line: ReadonlyArray<number>,
  reached: Reached,
) {
  const stack = yield* (yield* SourceControlProvider)
    .placeInStack(workspace, below?.number ?? null, line)
    .pipe(Effect.mapError(failedAt("stack")));
  yield* reach(reached, "stack");
  return stack;
});

const standsAlone = (below: OpenPullRequest | undefined, line: ReadonlyArray<number>) =>
  below === undefined && line.length < 2;

export const placeLine = (
  workspace: RegisteredWorkspace,
  below: OpenPullRequest | undefined,
  line: ReadonlyArray<number>,
  reached: Reached,
) => (standsAlone(below, line) ? Effect.succeed(null) : stackLine(workspace, below, line, reached));

export const withWriteKey = (origin: WorkflowActionOrigin, suffix: string) =>
  WorkflowActionOrigin.make({
    item: origin.item,
    workflow: origin.workflow,
    attempt: origin.attempt,
    lineage: origin.lineage,
    writeKey: `${origin.writeKey}:${suffix}`,
  });

export const recordPublication = Effect.fn("PullRequestPublication.recordPublication")(function* (
  request: { readonly workspace: RegisteredWorkspace; readonly origin: WorkflowActionOrigin },
  pullRequest: { readonly number: number; readonly url: string },
  publication: StackPublication,
  reached: Reached,
) {
  yield* (yield* WorkflowArtifactStore)
    .record(
      WorkflowActionArtifact.make({
        kind: "PullRequestUpdated",
        workspace: request.workspace.config.id,
        issue: WorkItemId.make(`#${pullRequest.number}`),
        url: pullRequest.url,
        origin: withWriteKey(request.origin, "publication"),
        publication,
      }),
    )
    .pipe(Effect.mapError(failedAt("record")));
  yield* reach(reached, "record");
});
