import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { DaemonLimitUpdate, maxSchedulerLimit } from "./daemon";
import { assertRejected } from "./schema-rejection-fixtures";

const decodeUpdate = Schema.decodeUnknownEffect(DaemonLimitUpdate);

describe("DaemonLimitUpdate", () => {
  it.effect("accepts each limit key with an expected revision", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(
        yield* decodeUpdate({ key: "global-concurrency", value: 8, expectedRevision: 2 }),
        {
          key: "global-concurrency",
          value: 8,
          expectedRevision: 2,
        },
      );
      assert.deepStrictEqual(
        yield* decodeUpdate({ key: "per-workspace-concurrency", value: 3, expectedRevision: 2 }),
        {
          key: "per-workspace-concurrency",
          value: 3,
          expectedRevision: 2,
        },
      );
      assert.deepStrictEqual(
        yield* decodeUpdate({ key: "daily-budget", value: maxSchedulerLimit, expectedRevision: 2 }),
        {
          key: "daily-budget",
          value: maxSchedulerLimit,
          expectedRevision: 2,
        },
      );
    }),
  );

  it.effect("rejects invalid values", () =>
    Effect.gen(function* () {
      yield* assertRejected(
        decodeUpdate({ key: "global-concurrency", value: 0, expectedRevision: 0 }),
        "Expected a value greater than 0",
      );
      yield* assertRejected(
        decodeUpdate({ key: "per-workspace-concurrency", value: -1, expectedRevision: 0 }),
        "Expected a value greater than 0",
      );
      yield* assertRejected(
        decodeUpdate({ key: "daily-budget", value: maxSchedulerLimit + 1, expectedRevision: 0 }),
        `Expected a value less than or equal to ${maxSchedulerLimit}`,
      );
      yield* assertRejected(
        decodeUpdate({ key: "daily-budget", value: 2.5, expectedRevision: 0 }),
        "Expected an integer",
      );
      yield* assertRejected(
        decodeUpdate({ key: "daily-budget", value: 2, expectedRevision: -1 }),
        '["expectedRevision"]',
      );
    }),
  );
});
