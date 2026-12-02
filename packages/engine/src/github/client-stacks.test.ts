import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import { vi } from "vitest";

import { GitHubClient, type GitHubClientService } from "./client";
import { fetchLayer, jsonResponse, repo } from "./client-fixtures";

const stacksUrl = "https://api.github.com/repos/colonylabs/cogwork/stacks";

const create = (client: GitHubClientService) => client.createStack(repo, [1440, 1441]);
const add = (client: GitHubClientService) => client.addToStack(repo, 3, [1442]);
const createCall = { method: "POST", url: stacksUrl, body: { pull_requests: [1440, 1441] } };
const addCall = { method: "POST", url: `${stacksUrl}/3/add`, body: { pull_requests: [1442] } };

describe("GitHub stack writes", () => {
  it.effect.each([
    {
      case: "creates a stack from the lower and the upper pull request, bottom to top",
      write: create,
      status: 201,
      call: createCall,
      outcome: Result.succeed(3),
    },
    {
      case: "adds the upper pull request to the stack",
      write: add,
      status: 200,
      call: addCall,
      outcome: Result.succeed(3),
    },
    {
      case: "fails a create that GitHub refuses with 422, and does not send it again",
      write: create,
      status: 422,
      call: createCall,
      outcome: Result.fail({ retryable: false, status: "(422)" }),
    },
    {
      case: "fails an add that GitHub refuses with 409, and does not send it again",
      write: add,
      status: 409,
      call: addCall,
      outcome: Result.fail({ retryable: true, status: "(409)" }),
    },
  ])("$case", ({ write, status, call, outcome }) => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(jsonResponse({ number: 3, message: "Validation Failed" }, status)),
    );

    return Effect.gen(function* () {
      const result = yield* Effect.result(write(yield* GitHubClient));

      const requests = yield* Effect.forEach(
        fetch.mock.calls,
        ([input, init]) => {
          const request = new Request(input, init);
          return Effect.promise(() => request.json()).pipe(
            Effect.map((body) => ({ method: request.method, url: request.url, body })),
          );
        },
        { concurrency: 1 },
      );
      assert.deepStrictEqual(requests, [call]);
      assert.deepStrictEqual(
        Result.mapError(result, (error) => ({
          retryable: error.retryable,
          status: /\(\d+\)/.exec(error.message)?.[0],
        })),
        outcome,
      );
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });
});
