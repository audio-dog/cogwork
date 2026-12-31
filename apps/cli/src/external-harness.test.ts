import { assert, describe, layer } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";

import { harnessRunners } from "./rpc";

describe("harness registration", () => {
  layer(ConfigProvider.layer(ConfigProvider.fromEnv({ env: {} })))((it) => {
    it.effect("registers the owned and external Harnesses when no replay fixture is configured", () =>
      Effect.gen(function* () {
        const runners = yield* harnessRunners;
        assert.deepStrictEqual(
          runners.map((runner) => runner.name),
          ["provider", "cursor", "claude", "claude-ramp-router", "codex"],
        );
      }),
    );

    it.effect("[AS-7601] registers each external Harness, and Ramp Router names its stored key", () =>
      Effect.gen(function* () {
        const runners = yield* harnessRunners;
        assert.includeMembers(
          runners.map((runner) => runner.name),
          ["cursor", "claude", "claude-ramp-router", "codex"],
        );
        assert.deepStrictEqual(
          runners.find((runner) => runner.name === "claude-ramp-router")?.authentication,
          { mode: "byok", reference: "Ramp Router key in the Credential store" },
        );
      }),
    );
  });

  layer(
    ConfigProvider.layer(
      ConfigProvider.fromEnv({ env: { COGWORK_REPLAY_FIXTURE: "/tmp/replay-fixture.json" } }),
    ),
  )((it) => {
    it.effect("registers replay when its fixture is configured", () =>
      Effect.gen(function* () {
        const runners = yield* harnessRunners;
        assert.deepStrictEqual(
          runners.map((runner) => runner.name),
          ["provider", "cursor", "claude", "claude-ramp-router", "codex", "replay"],
        );
      }),
    );
  });
});
