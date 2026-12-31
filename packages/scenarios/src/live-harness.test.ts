import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import { Effect } from "effect";

import { acquireFolder } from "./live-folder.ts";
import { findLiveHarness } from "./live-harness.mjs";
import { readText, writeProgram } from "./live-probe.mjs";

const find = (name: string) => Effect.promise(() => findLiveHarness(name));

const useMachine = Effect.fn("useMachine")(function* (files: Record<string, string> = {}) {
  const folder = yield* acquireFolder(files);
  vi.stubEnv("HOME", folder);
  vi.stubEnv("PATH", folder);
  vi.stubEnv("COGWORK_HOME", `${folder}/data`);
  vi.stubEnv("RAMP_ROUTER_API_KEY", undefined);
  return folder;
});

const useClaude = Effect.fn("useClaude")(function* (files: Record<string, string> = {}) {
  const folder = yield* useMachine(files);
  yield* Effect.promise(() => writeProgram(folder, "claude", 'echo "1.0.0 (Claude Code)"'));
  return folder;
});

const storedKey = {
  "data/credentials.json": `{
    "providerKeys": [
      { "provider": "openai", "key": "a-different-key" },
      { "provider": "ramp-router", "key": "stored-key" }
    ]
  }`,
};

afterEach(() => vi.unstubAllEnvs());

describe("findLiveHarness", () => {
  it.live("takes the key of Ramp Router from the variable, before the Credential store [LJ-04]", () =>
    Effect.gen(function* () {
      const folder = yield* useClaude(storedKey);
      vi.stubEnv("RAMP_ROUTER_API_KEY", "variable-key");

      const found = yield* find("claude-ramp-router");

      assert.nestedPropertyVal(found, "harness.cliPath", `${folder}/claude`);
      assert.nestedPropertyVal(found, "harness.cliVersion", "1.0.0 (Claude Code)");
      assert.nestedPropertyVal(found, "harness.variables.RAMP_ROUTER_API_KEY", "variable-key");
    }),
  );

  it.live("takes the key of Ramp Router from the Credential store when no variable has it [LJ-04]", () =>
    Effect.gen(function* () {
      yield* useClaude(storedKey);

      const found = yield* find("claude-ramp-router");

      assert.nestedPropertyVal(found, "harness.variables.RAMP_ROUTER_API_KEY", "stored-key");
    }),
  );

  it.live("does not run Ramp Router with no key [LJ-04, LJ-08]", () =>
    Effect.gen(function* () {
      yield* useClaude();

      assert.deepStrictEqual(yield* find("claude-ramp-router"), {
        notRun:
          "Claude Code (Ramp Router) has no key. Set RAMP_ROUTER_API_KEY, or store the key with `cogwork login key --provider ramp-router`.",
      });
    }),
  );

  it.live("does not run a Harness with no CLI [LJ-08]", () =>
    Effect.gen(function* () {
      yield* useMachine();

      assert.deepStrictEqual(yield* find("codex"), {
        notRun: "`codex` is not on the PATH. Install Codex.",
      });
    }),
  );

  it.live("does not run a Harness with no sign-in, and starts no sign-in [LJ-08]", () =>
    Effect.gen(function* () {
      const folder = yield* useMachine();
      const script = `echo "$*" >> '${folder}/arguments'\necho "Not logged in" >&2\nexit 1`;
      yield* Effect.promise(() => writeProgram(folder, "codex", script));

      assert.deepStrictEqual(yield* find("codex"), {
        notRun: "Codex has no sign-in on this machine. The person runs `codex login`.",
      });
      assert.strictEqual(yield* Effect.promise(() => readText(`${folder}/arguments`)), "login status\n");
    }),
  );
});
