import { isTrackerItem, type TrackerItem } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import { WorktreeManager } from "./git/worktree";
import { IssueTracker } from "./issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { verifyPullRequest } from "./pull-request-publication";
import { SourceControlProvider } from "./source-control";
import { checkPublication } from "./verify-publication-tool";
import { decodeFailure, type TargetContext, WorkflowActionPlanDecodeError } from "./workflow-action-entry";
import {
  currentPullRequestTarget,
  planReadFailure,
  sourceControlActionRow,
  sourceControlEntry,
} from "./workflow-actions-source-control";

const unpublishedReason = Effect.fn("WorkflowActionPlan.unpublishedReason")(function* (
  context: TargetContext,
  workspace: RegisteredWorkspace,
  item: TrackerItem,
) {
  const { issueTracker } = context;
  if (!issueTracker) {
    return yield* decodeFailure("Agent publishes the pull request needs the issue tracker for an Issue");
  }
  const publication = yield* checkPublication({ workspace, item }).pipe(
    Effect.provideService(IssueTracker, issueTracker),
    Effect.mapError(planReadFailure),
  );
  return publication.status === "published" ? null : publication.reason;
});

const verifyPublication = Effect.fn("WorkflowActionPlan.verifyPublication")(function* (
  context: TargetContext,
  workspace: RegisteredWorkspace,
  item: TrackerItem,
  branch: string,
) {
  if (Predicate.isTagged(item, "Issue")) return yield* unpublishedReason(context, workspace, item);
  const { worktrees } = context;
  if (!worktrees) {
    return yield* decodeFailure(
      "Agent publishes the pull request needs the Worktree manager for a pull request",
    );
  }
  return yield* verifyPullRequest({ workspace, item, branch }).pipe(
    Effect.provideService(WorktreeManager, worktrees),
    Effect.mapError(planReadFailure),
  );
});

const publishedPullRequestTarget = Effect.fn("WorkflowActionPlan.publishedPullRequestTarget")(function* (
  context: TargetContext,
) {
  const target = yield* currentPullRequestTarget(context);
  if (!Predicate.isTagged(target, "CurrentPullRequest")) return target;
  const { item } = target;
  const workspace = context.workspaces.find(({ config }) => config.id === target.workspace);
  const { sourceControl, runBranch } = context;
  const verifiable = isTrackerItem(item) && workspace && sourceControl && runBranch;
  if (!verifiable) {
    return yield* decodeFailure(
      "Agent publishes the pull request needs an Issue or a pull request, its Workspace, and the Run's branch",
    );
  }
  const missing = yield* verifyPublication(context, workspace, item, runBranch).pipe(
    Effect.provideService(SourceControlProvider, sourceControl),
  );
  if (missing !== null) {
    return yield* WorkflowActionPlanDecodeError.make({
      reason: "declined",
      decline: "unpublished",
      message: missing,
    });
  }
  return target;
});

export const publicationActionEntries = [
  sourceControlEntry(
    sourceControlActionRow("agent-publishes-pull-request", "Agent publishes the pull request", "full", []),
    publishedPullRequestTarget,
    () => Effect.succeed(null),
    "item-else-agent",
    ["publish-pull-request", "restack-pull-request", "verify-publication", "stack-state"],
  ),
];
