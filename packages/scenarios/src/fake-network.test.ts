import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { acquireFakeNetwork } from "./acquire-fake-network.ts";
import { sendRequests } from "./proxy-requests.mjs";

describe("the proxy of an instance", () => {
  it.live("[FG-02] refuses a host that has no fake, and records the request", () =>
    Effect.gen(function* () {
      const { environment, refused } = yield* acquireFakeNetwork({
        "fake.example": (_request, response) => response.end("the fake host"),
      });
      const answers = yield* Effect.promise(() =>
        sendRequests(environment, [{ url: "https://fake.example/" }, { url: "https://provider.invalid/" }]),
      );
      assert.deepStrictEqual(answers, [{ status: 200, body: "the fake host" }, "no answer"]);
      assert.deepStrictEqual(refused, ["CONNECT provider.invalid:443"]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
