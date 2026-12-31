import * as Effect from "effect/Effect";
import type * as HttpClientError from "effect/http/HttpClientError";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import type * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Schema from "effect/Schema";

import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { GitHubRepoRef } from "./client";
import { type GitHubTransport, repoPath, toUnavailable, unavailable } from "./client-transport";

const decodeStack = Schema.decodeUnknownEffect(Schema.Struct({ number: Schema.Finite }));
const decodeStackPullRequests = Schema.decodeUnknownEffect(
  Schema.Struct({ pull_requests: Schema.Array(Schema.Struct({ number: Schema.Finite })) }),
);

const concurrentChange = { retryable: true, reason: "a different request is changing the stack" };

const refusals = {
  "stack write": new Map([
    [409, concurrentChange],
    [
      422,
      {
        retryable: false,
        reason:
          "the pull requests cannot form a stack, for example because the base of the upper one is not the head branch of the lower one",
      },
    ],
  ]),
  unstack: new Map([
    [
      200,
      {
        retryable: false,
        reason: "some pull requests stay in the stack, for example because one is queued to merge",
      },
    ],
    [409, concurrentChange],
    [
      422,
      {
        retryable: false,
        reason: "no pull request of the stack can leave it, for example because each one is queued to merge",
      },
    ],
  ]),
};

const refusedBy = (operation: keyof typeof refusals, status: number) => {
  const refusal = refusals[operation].get(status);
  if (refusal === undefined) return Effect.void;
  return Effect.fail(
    new IssueTrackerError({
      reason: "unavailable",
      retryable: refusal.retryable,
      writeMayHaveCommitted: status < 300,
      message: `GitHub refused the ${operation} (${status}): ${refusal.reason}`,
    }),
  );
};

export const make = ({ send, fetchJson }: GitHubTransport) => {
  const sendStackRequest = Effect.fn("github.sendStackRequest")(function* <A>(
    repo: GitHubRepoRef,
    operation: keyof typeof refusals,
    request: HttpClientRequest.HttpClientRequest,
    consume: (
      response: HttpClientResponse.HttpClientResponse,
    ) => Effect.Effect<A, HttpClientError.HttpClientError>,
  ) {
    const { status, value } = yield* send(
      repo,
      request,
      (response) => Effect.map(consume(response), (value) => ({ status: response.status, value })),
      [...refusals[operation].keys()],
    ).pipe(Effect.mapError((error) => error.error));
    yield* refusedBy(operation, status);
    return value;
  });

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
    const body = yield* sendStackRequest(repo, "stack write", request, (response) => response.json);
    const stack = yield* Effect.mapError(decodeStack(body), (error) => unavailable(error.message, true));
    return stack.number;
  });

  const unstack = Effect.fn("github.unstack")(function* (repo: GitHubRepoRef, stack: number) {
    return yield* sendStackRequest(
      repo,
      "unstack",
      HttpClientRequest.post(repoPath(repo, `/stacks/${stack}/unstack`)),
      () => Effect.undefined,
    );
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
    unstack,
  };
};
