import { isTrackerItem } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import { Coordination } from "./coordination";
import { verify, verifyPullRequest } from "./pull-request-publication";
import { SourceControlProvider } from "./source-control";
import { decodeFailure, type TargetContext, WorkflowActionPlanDecodeError } from "./workflow-action-entry";
import { WorktreeManager } from "./worktree";
import {
  currentPullRequestTarget,
  planReadFailure,
  sourceControlActionRow,
  sourceControlEntry,
} from "./workflow-actions-source-control";

const publishedPullRequestTarget = Effect.fn("WorkflowActionPlan.publishedPullRequestTarget")(function* (
  context: TargetContext,
) {
  const target = yield* currentPullRequestTarget(context);
  if (!Predicate.isTagged(target, "CurrentPullRequest")) return target;
  const { item } = target;
  const workspace = context.workspaces.find(({ config }) => config.id === target.workspace);
  const { sourceControl, worktrees, coordination, runBranch } = context;
  const verifiable =
    isTrackerItem(item) && workspace && sourceControl && worktrees && coordination && runBranch;
  if (!verifiable) {
    return yield* decodeFailure(
      "Agent publishes the pull request needs an Issue or a pull request, its Workspace, and the Run's branch",
    );
  }
  const verification = Predicate.isTagged(item, "PullRequest")
    ? verifyPullRequest({ workspace, item, branch: runBranch })
    : verify({ workspace, item, branch: runBranch, stackedOn: context.stackedOn });
  const missing = yield* verification.pipe(
    Effect.provideService(SourceControlProvider, sourceControl),
    Effect.provideService(WorktreeManager, worktrees),
    Effect.provideService(Coordination, coordination),
    Effect.mapError(planReadFailure),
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
    sourceControlActionRow(
      "agent-publishes-pull-request",
      "Agent publishes the pull request",
      "full",
      [],
    ),
    publishedPullRequestTarget,
    () => Effect.succeed(null),
    "item-else-agent",
    ["publish-pull-request"],
  ),
];
