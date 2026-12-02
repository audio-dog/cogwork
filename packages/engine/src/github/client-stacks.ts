import * as Effect from "effect/Effect";
import type * as HttpClientError from "effect/http/HttpClientError";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import type * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { IssueTrackerError } from "../issue-tracker";
import type { GitHubRepoRef } from "./client";
import { type GitHubTransport, repoPath, unavailable } from "./client-transport";

const decodeStack = Schema.decodeUnknownEffect(Schema.Struct({ number: Schema.Finite }));

const stackRefusals: Record<number, { readonly retryable: boolean; readonly reason: string }> = {
  409: { retryable: true, reason: "a different request is changing the stack" },
  422: {
    retryable: false,
    reason:
      "the pull requests cannot form a stack: the base of the upper one must be the head branch of the lower one",
  },
};

const refusedStatuses = Object.keys(stackRefusals).map(Number);

const stackOutcome = (
  response: HttpClientResponse.HttpClientResponse,
): Effect.Effect<Result.Result<unknown, IssueTrackerError>, HttpClientError.HttpClientError> => {
  const refusal = stackRefusals[response.status];
  if (!refusal) return Effect.map(response.json, Result.succeed);
  return Effect.succeed(
    Result.fail(
      new IssueTrackerError({
        reason: "unavailable",
        retryable: refusal.retryable,
        writeMayHaveCommitted: false,
        message: `GitHub refused the stack write (${response.status}): ${refusal.reason}`,
      }),
    ),
  );
};

export const makeStackClient = ({ send }: GitHubTransport) => {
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
    const outcome = yield* send(repo, request, stackOutcome, refusedStatuses).pipe(
      Effect.mapError((error) => error.error),
    );
    const body = yield* Effect.fromResult(outcome);
    const stack = yield* Effect.mapError(decodeStack(body), (error) => unavailable(error.message, true));
    return stack.number;
  });

  return {
    createStack: (repo: GitHubRepoRef, pullRequests: ReadonlyArray<number>) =>
      writeStack(repo, "/stacks", pullRequests),
    addToStack: (repo: GitHubRepoRef, stack: number, pullRequests: ReadonlyArray<number>) =>
      writeStack(repo, `/stacks/${stack}/add`, pullRequests),
  };
};
