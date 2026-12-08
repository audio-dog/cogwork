import * as Effect from "effect/Effect";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Schema from "effect/Schema";

import { IssueTrackerError } from "../issue-tracker";
import type { GitHubRepoRef } from "./client";
import { type GitHubTransport, repoPath, toUnavailable, unavailable } from "./client-transport";

const decodeStack = Schema.decodeUnknownEffect(Schema.Struct({ number: Schema.Finite }));
const decodeStackPullRequests = Schema.decodeUnknownEffect(
  Schema.Struct({ pull_requests: Schema.Array(Schema.Struct({ number: Schema.Finite })) }),
);

const stackRefusals = new Map([
  [409, { retryable: true, reason: "a different request is changing the stack" }],
  [
    422,
    {
      retryable: false,
      reason:
        "the pull requests cannot form a stack, for example because the base of the upper one is not the head branch of the lower one",
    },
  ],
]);

const refusedStatuses = [...stackRefusals.keys()];

export const make = ({ send, fetchJson }: GitHubTransport) => {
  const writeStack = Effect.fn("github.writeStack")(function* (
    repo: GitHubRepoRef,
    path: string,
    pullRequests: ReadonlyArray<number>,
  ) {
    const request = yield* Effect.mapError(
      HttpClientRequest.bodyJson(HttpClientRequest.post(repoPath(repo, path)), {
        pull_requests: pullRequests,
      }),
      (error) => unavailable(error.message, false),
    );
    const response = yield* send(
      repo,
      request,
      (response) => Effect.map(response.json, (body) => ({ status: response.status, body })),
      refusedStatuses,
    ).pipe(Effect.mapError((error) => error.error));
    const refusal = stackRefusals.get(response.status);
    if (refusal) {
      return yield* new IssueTrackerError({
        reason: "unavailable",
        retryable: refusal.retryable,
        writeMayHaveCommitted: false,
        message: `GitHub refused the stack write (${response.status}): ${refusal.reason}`,
      });
    }
    const stack = yield* Effect.mapError(decodeStack(response.body), (error) =>
      unavailable(error.message, true),
    );
    return stack.number;
  });

  const stackPullRequests = Effect.fn("github.stackPullRequests")(function* (
    repo: GitHubRepoRef,
    stack: number,
  ) {
    const json = yield* fetchJson(repo, repoPath(repo, `/stacks/${stack}`));
    const { pull_requests } = yield* Effect.mapError(decodeStackPullRequests(json), toUnavailable);
    return pull_requests.map(({ number }) => number);
  });

  return {
    stackPullRequests,
    createStack: (repo: GitHubRepoRef, pullRequests: ReadonlyArray<number>) =>
      writeStack(repo, "/stacks", pullRequests),
    addToStack: (repo: GitHubRepoRef, stack: number, pullRequests: ReadonlyArray<number>) =>
      writeStack(repo, `/stacks/${stack}/add`, pullRequests),
  };
};
