import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { baseBranchOf } from "../git/worktree-settings";
import type { IssueTrackerError, TrackerItem } from "../issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "../projector";
import type { RequestCaller } from "../request-budget";
import type { OpenPullRequest } from "../source-control";
import { type StackPullRequest, StackSelection, selectStack } from "../stack-selection";

export type BlockerReads = Pick<TrackerItem, "openBlockers" | "openBlockerIds">;

const openBlockersOf = ({ openBlockers, openBlockerIds }: BlockerReads) =>
  openBlockers === 0
    ? Option.some([])
    : Option.filter(Option.fromUndefinedOr(openBlockerIds), (ids) => ids.length > 0);

export const stackPullRequestOf = (pull: OpenPullRequest): StackPullRequest => ({
  number: pull.number,
  headRef: pull.headBranch,
  closingIssueNumbers: pull.closingIssueNumbers,
  sameRepository: pull.sameRepositoryHead,
  trustedAuthor: pull.trustedAuthor,
  stack: pull.stack,
});

const unreadPullRequests = (error: IssueTrackerError) =>
  StackSelection.cases.Wait.make({ reason: `The open pull requests could not be read: ${error.message}` });

export const stackSelectionOf = (
  workspace: RegisteredWorkspace,
  reads: BlockerReads,
  pullRequests: Effect.Effect<ReadonlyArray<OpenPullRequest>, IssueTrackerError, RequestCaller>,
) => {
  const openBlockers = openBlockersOf(reads);
  const selection = (pulls: ReadonlyArray<OpenPullRequest>) =>
    selectStack({
      openBlockers,
      pullRequests: pulls.map(stackPullRequestOf),
      baseBranch: baseBranchOf(workspace.config.worktrees),
      linearHistory: workspace.config.linearHistory,
    });
  const readsPullRequests =
    !workspace.config.linearHistory && Option.exists(openBlockers, (blockers) => blockers.length > 0);
  if (!readsPullRequests) return Effect.succeed(selection([]));
  return pullRequests.pipe(
    Effect.map(selection),
    Effect.catchTag("IssueTrackerError", (error) => Effect.succeed(unreadPullRequests(error))),
  );
};
