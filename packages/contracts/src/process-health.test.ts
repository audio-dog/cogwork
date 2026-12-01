import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { DesktopProcessHealthSample, ProcessHealthSample } from "./daemon";
import { assertRejected } from "./schema-rejection-fixtures";

const decode = Schema.decodeUnknownEffect(ProcessHealthSample);

describe("ProcessHealthSample", () => {
  it.effect("decodes bounded process measurements", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(
        yield* decode({
          process: "renderer",
          sampledAtMillis: 1_000,
          heapUsedBytes: 400,
          heapLimitBytes: 1_000,
          privateBytes: 800,
          protocolInboxDepth: 3,
          eventsAppliedPerSecond: 12.5,
        }),
        {
          process: "renderer",
          sampledAtMillis: 1_000,
          heapUsedBytes: 400,
          heapLimitBytes: 1_000,
          privateBytes: 800,
          protocolInboxDepth: 3,
          eventsAppliedPerSecond: 12.5,
        },
      );
    }),
  );

  it.effect("rejects unknown processes and negative measurements", () =>
    Effect.gen(function* () {
      yield* assertRejected(
        decode({ process: "gpu", sampledAtMillis: 1 }),
        '{ readonly "process": "daemon", ... }',
      );
      yield* assertRejected(
        decode({ process: "main", sampledAtMillis: 1, ipcFramesToRendererPerSecond: -1 }),
        '["ipcFramesToRendererPerSecond"]',
      );
    }),
  );

  it.effect("keeps daemon samples off the desktop reporting boundary", () =>
    assertRejected(
      Schema.decodeUnknownEffect(DesktopProcessHealthSample)({ process: "daemon", sampledAtMillis: 1 }),
      'Expected { readonly "process": "main", ... } | { readonly "process": "renderer", ... }',
    ),
  );
});
