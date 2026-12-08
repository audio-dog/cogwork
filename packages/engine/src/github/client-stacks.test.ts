import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import type * as Schema from "effect/Schema";

import { GitHubClient, type GitHubClientService } from "./client";
import { fetchLayer, jsonResponse, repo } from "./client-fixtures";

const stacksUrl = "https://api.github.com/repos/colonylabs/cogwork/stacks";

const create = (client: GitHubClientService) => client.createStack(repo, [1440, 1441]);
const add = (client: GitHubClientService) => client.addToStack(repo, 3, [1442]);
const createCall = { method: "POST", url: stacksUrl, body: { pull_requests: [1440, 1441] } };
const addCall = { method: "POST", url: `${stacksUrl}/3/add`, body: { pull_requests: [1442] } };
const stackBody: Schema.Json = { number: 3 };
const validationFailedBody: Schema.Json = { message: "Validation Failed" };
const conflictBody: Schema.Json = { message: "Conflict" };

const sentRequest = (request: Request) =>
  Effect.promise(() => request.json()).pipe(
    Effect.map((body) => ({ method: request.method, url: request.url, body })),
  );

const respondingWith = (body: Schema.Json, status: number) =>
  vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse(body, status)));

const stackRead = respondingWith(
  {
    number: 3,
    open: true,
    pull_requests: [
      { number: 1440, state: "closed", merged_at: "2026-12-02T18:13:09Z" },
      { number: 1441, state: "open", merged_at: null },
      { number: 1442, state: "open", merged_at: null },
    ],
  },
  200,
);

describe("GitHub stack writes", () => {
  it.effect.each([
    {
      case: "creates a stack from the lower and the upper pull request, bottom to top",
      write: create,
      fetch: respondingWith(stackBody, 201),
      call: createCall,
      outcome: Result.succeed(3),
    },
    {
      case: "adds the upper pull request to the stack",
      write: add,
      fetch: respondingWith(stackBody, 200),
      call: addCall,
      outcome: Result.succeed(3),
    },
    {
      case: "fails a create that GitHub refuses with 422, and does not send it again",
      write: create,
      fetch: respondingWith(validationFailedBody, 422),
      call: createCall,
      outcome: Result.fail({
        retryable: false,
        message:
          "GitHub refused the stack write (422): the pull requests cannot form a stack, for example because the base of the upper one is not the head branch of the lower one",
      }),
    },
    {
      case: "fails an add that GitHub refuses with 409, and does not send it again",
      write: add,
      fetch: respondingWith(conflictBody, 409),
      call: addCall,
      outcome: Result.fail({
        retryable: true,
        message: "GitHub refused the stack write (409): a different request is changing the stack",
      }),
    },
  ])("$case", ({ write, fetch, call, outcome }) =>
    Effect.gen(function* () {
      const result = yield* Effect.result(write(yield* GitHubClient));

      const requests = yield* Effect.forEach(
        fetch.mock.calls,
        ([input, init]) => sentRequest(new Request(input, init)),
        { concurrency: 1 },
      );
      assert.deepStrictEqual(requests, [call]);
      assert.deepStrictEqual(
        Result.mapError(result, ({ retryable, message }) => ({ retryable, message })),
        outcome,
      );
    }).pipe(Effect.provide(fetchLayer(fetch))),
  );
});

describe("GitHub stack read", () => {
  it.effect("reads the pull requests of a stack bottom to top, merged ones included", () =>
    Effect.gen(function* () {
      const pullRequests = yield* (yield* GitHubClient).stackPullRequests(repo, 3);

      assert.deepStrictEqual(pullRequests, [1440, 1441, 1442]);
      assert.deepStrictEqual(
        stackRead.mock.calls.map(([input, init]) => new Request(input, init).url),
        [`${stacksUrl}/3`],
      );
    }).pipe(Effect.provide(fetchLayer(stackRead))),
  );
});
