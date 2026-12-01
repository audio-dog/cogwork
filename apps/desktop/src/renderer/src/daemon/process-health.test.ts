import type { DesktopProcessHealthSample } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";

import {
  recordDaemonEventsApplied,
  recordProtocolInboxChange,
  reportDesktopProcessHealth,
  resetProtocolInboxDepth,
} from "./process-health";

const samples = [
  {
    process: "main",
    sampledAtMillis: 1_000,
    heapUsedBytes: 400,
  },
  {
    process: "renderer",
    sampledAtMillis: 1_000,
    heapUsedBytes: 200,
  },
] satisfies ReadonlyArray<DesktopProcessHealthSample>;

describe("desktop process health reporter", () => {
  it.effect("enriches renderer samples with protocol activity", () =>
    Effect.gen(function* () {
      recordProtocolInboxChange(2);
      recordDaemonEventsApplied(5);

      const reported = yield* Deferred.make<ReadonlyArray<DesktopProcessHealthSample>>();
      yield* reportDesktopProcessHealth(
        () => Promise.resolve(samples),
        (next) => Deferred.succeed(reported, next).pipe(Effect.asVoid),
      ).pipe(Effect.forkScoped);
      const current = yield* Deferred.await(reported);

      const renderer = current.find((sample) => sample.process === "renderer");
      assert.strictEqual(renderer?.protocolInboxDepth, 2);
      resetProtocolInboxDepth();
    }),
  );
});
