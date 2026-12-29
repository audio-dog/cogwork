import * as Effect from "effect/Effect";

import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "../projector";
import type { OpenPullRequest, PullRequestStack } from "../source-control";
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

const writeLine = Effect.fn("github.writeLine")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  below: number | null,
  lower: PullRequestStack | undefined,
  line: ReadonlyArray<number>,
) {
  if (below === null) return yield* client.createStack(target, line);
  if (lower === undefined) return yield* client.createStack(target, [below, ...line]);
  if (lower.position !== lower.size) {
    return yield* stackRefusal(
      `Pull request #${below} is not the top of its stack, and GitHub adds only above the top`,
    );
  }
  return yield* client.addToStack(target, lower.number, line);
});

export const placeInStackOf = (client: GitHubClientService) =>
  Effect.fn("github.placeInStack")(function* (
    workspace: RegisteredWorkspace,
    below: number | null,
    pullRequests: ReadonlyArray<number>,
  ) {
    const target = yield* sourceControlTarget(workspace);
    const pulls = yield* client.listPulls(target);
    const stackOf = (number: number | undefined) => pulls.find((pull) => pull.number === number)?.stack;
    const lower = below === null ? undefined : stackOf(below);
    const [first] = pullRequests;
    const upper = stackOf(first);
    const alreadyAbove =
      upper !== undefined && lower?.number === upper.number && upper.position === lower.position + 1;
    if (alreadyAbove) return upper.number;
    if (upper) return yield* stackRefusal(`Pull request #${first} is already in stack ${upper.number}`);
    return yield* writeLine(client, target, below, lower, pullRequests);
  });
