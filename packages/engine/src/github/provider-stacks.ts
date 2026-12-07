import * as Effect from "effect/Effect";

import { IssueTrackerError } from "../issue-tracker";
import type { RegisteredWorkspace } from "../projector";
import type { OpenPullRequest } from "../source-control";
import { type GitHubClientService, type GitHubRepoRef, type RawPull, trustedAuthor } from "./client";
import { sourceControlTarget } from "./source-control-target";

export const sameRepositoryHead = (target: GitHubRepoRef, pull: RawPull) =>
  pull.headRepository?.toLowerCase() === `${target.owner}/${target.name}`.toLowerCase();

export const baseBranchOf = (workspace: RegisteredWorkspace, pull: RawPull) =>
  pull.baseRef ?? workspace.config.worktrees?.baseBranch ?? "main";

export const openPullRequestsOf = (client: GitHubClientService) =>
  Effect.fn("github.openPullRequests")(function* (workspace: RegisteredWorkspace) {
    const target = yield* sourceControlTarget(workspace);
    const [pulls, actorLogin] = yield* Effect.all(
      [client.listPulls(target), client.authenticatedLogin(target)],
      {
        concurrency: 1,
      },
    );
    const trust = trustedAuthor(client, target, actorLogin);
    return yield* Effect.forEach(
      pulls,
      (pull) =>
        Effect.map(trust(pull), (trusted): OpenPullRequest => ({
          number: pull.number,
          headBranch: pull.headRef,
          baseBranch: baseBranchOf(workspace, pull),
          draft: pull.draft,
          author: pull.authorLogin,
          byConnectedAccount: pull.authorLogin === actorLogin,
          trustedAuthor: trusted,
          closingIssueNumbers: pull.closingIssueNumbers,
          sameRepositoryHead: sameRepositoryHead(target, pull),
          stack: pull.stack ?? null,
        })),
      { concurrency: 1 },
    );
  });

const stackRefusal = (message: string) =>
  new IssueTrackerError({ reason: "unavailable", retryable: false, writeMayHaveCommitted: false, message });

export const stackPullRequestOf = (client: GitHubClientService) =>
  Effect.fn("github.stackPullRequest")(function* (
    workspace: RegisteredWorkspace,
    below: number,
    pullRequest: number,
  ) {
    const target = yield* sourceControlTarget(workspace);
    const pulls = yield* client.listPulls(target);
    const stackOf = (number: number) => pulls.find((pull) => pull.number === number)?.stack;
    const lower = stackOf(below);
    const upper = stackOf(pullRequest);
    const alreadyAbove =
      upper !== undefined && lower?.number === upper.number && upper.position === lower.position + 1;
    if (alreadyAbove) return upper.number;
    if (upper) return yield* stackRefusal(`Pull request #${pullRequest} is already in stack ${upper.number}`);
    if (!lower) return yield* client.createStack(target, [below, pullRequest]);
    if (lower.position !== lower.size) {
      return yield* stackRefusal(
        `Pull request #${below} is not the top of its stack, and GitHub adds only above the top`,
      );
    }
    return yield* client.addToStack(target, lower.number, [pullRequest]);
  });
