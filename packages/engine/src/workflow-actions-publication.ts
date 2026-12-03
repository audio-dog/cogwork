import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import { verify } from "./pull-request-publication";
import { SourceControlProvider } from "./source-control";
import { decodeFailure, type TargetContext, WorkflowActionPlanDecodeError } from "./workflow-action-entry";
import {
  currentPullRequestTarget,
  planReadFailure,
  sourceControlActionRow,
  sourceControlEntry,
} from "./workflow-actions-source-control";
import { baseBranchOf } from "./worktree-settings";

const publishedPullRequestTarget = Effect.fn("WorkflowActionPlan.publishedPullRequestTarget")(function* (
  context: TargetContext,
) {
  const target = yield* currentPullRequestTarget(context);
  if (!Predicate.isTagged(target, "CurrentPullRequest")) return target;
  const { item } = target;
  const workspace = context.workspaces.find(({ config }) => config.id === target.workspace);
  const { sourceControl, runBranch } = context;
  const verifiable = Predicate.isTagged(item, "Issue") && workspace && sourceControl && runBranch;
  if (!verifiable) {
    return yield* decodeFailure(
      "Agent publishes the pull request needs an Issue, its Workspace, and the Run's branch",
    );
  }
  const missing = yield* verify({
    workspace,
    item,
    branch: runBranch,
    base: baseBranchOf(workspace.config.worktrees),
  }).pipe(Effect.provideService(SourceControlProvider, sourceControl), Effect.mapError(planReadFailure));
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
      [],
      ["issue"],
    ),
    publishedPullRequestTarget,
    () => Effect.succeed(null),
    "item-else-agent",
    ["publish-pull-request"],
  ),
];
