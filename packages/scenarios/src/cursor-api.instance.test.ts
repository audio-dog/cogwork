import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { CursorApiVerbs } from "./abilities/cursor-api.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { runCursorClient } from "./fake-cursor-api-probe.mjs";
import { readMainProcess } from "./start-cogwork-probe.mjs";
import { applicationOf } from "./start-cogwork.mjs";

const refusedRequest = "CONNECT provider.invalid:443";

describe("the ability cursor-api", () => {
  it.live(
    "[AS-2317] gives the instance a signed-in Cursor account and the list of the refused requests",
    () =>
      Effect.gen(function* () {
        const cogwork = yield* acquireCogwork<CursorApiVerbs>();
        assert.notInclude(cogwork.refusedRequests(), refusedRequest);

        const { environment } = yield* Effect.promise(() => readMainProcess(applicationOf(cogwork)));
        const { checks } = yield* Effect.promise(() => runCursorClient(environment, ["a-key"]));

        assert.include(cogwork.refusedRequests(), refusedRequest);
        assert.strictEqual(checks["a-key"]?.exchange.status, 200);
        assert.strictEqual(checks["a-key"]?.usage?.status, 200);
      }),
  );
});
