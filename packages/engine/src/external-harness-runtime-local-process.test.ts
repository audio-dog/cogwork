import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import type { SandboxHandle } from "@tanstack/ai-sandbox";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { defaultInheritedEnvironment } from "./external-harness-runtime";
import {
  environmentVariablesToRemove,
  withLocalProcessSandbox,
} from "./external-harness-runtime-local-process";

afterEach(() => vi.restoreAllMocks());

const lateSecretName = "COGWORK_LATE_EXTERNAL_SECRET";

const setHostVariable = (name: string, value: string) =>
  Effect.sync(() => {
    Reflect.set(process.env, name, value);
  });

const unsetHostVariable = (name: string) =>
  Effect.sync(() => {
    Reflect.deleteProperty(process.env, name);
  });

const restoreHostVariable = (name: string, previous: string | undefined) =>
  previous === undefined ? unsetHostVariable(name) : setHostVariable(name, previous);

const printSandboxVariable = (sandbox: SandboxHandle, name: string) =>
  Effect.tryPromise({
    try: (signal) =>
      sandbox.process.exec(`node -e 'process.stdout.write(process.env[process.argv[1]] ?? "")' '${name}'`, {
        signal,
      }),
    catch: String,
  }).pipe(Effect.timeout("5 seconds"));

describe("external Harness runtime local process sandbox", { timeout: 30_000 }, () => {
  it("removes every environment variable outside the inherited list", () => {
    assert.deepStrictEqual(
      environmentVariablesToRemove(
        ["PATH", "COGWORK_ALLOWED", "COGWORK_REMOVED"],
        ["PATH", "COGWORK_ALLOWED"],
      ),
      ["COGWORK_REMOVED"],
    );
    assert.deepStrictEqual(
      environmentVariablesToRemove(
        ["PATH", "COGWORK_ALLOWED", "COGWORK_REMOVED"],
        ["PATH"],
        ["COGWORK_ALLOWED"],
        ["PATH"],
      ),
      ["PATH", "COGWORK_REMOVED"],
    );
  });

  it("matches environment variable names case-insensitively on Windows", () => {
    vi.spyOn(process, "platform", "get").mockReturnValue("win32");
    assert.deepStrictEqual(environmentVariablesToRemove(["Path", "SECRET"], ["PATH"]), ["SECRET"]);
  });

  it.effect("removes environment variables added after sandbox creation", () =>
    withLocalProcessSandbox(process.cwd(), defaultInheritedEnvironment, String, (sandbox) =>
      Effect.acquireUseRelease(
        Config.option(Config.String(lateSecretName)).pipe(Effect.map(Option.getOrUndefined), Effect.orDie),
        () =>
          Effect.gen(function* () {
            yield* setHostVariable(lateSecretName, "late-secret");
            const result = yield* printSandboxVariable(sandbox, lateSecretName);
            assert.strictEqual(result.stdout, "");
          }),
        (previous) => restoreHostVariable(lateSecretName, previous),
      ),
    ),
  );

  it("keeps the Codex inherited environment unchanged", () => {
    assert.deepStrictEqual(defaultInheritedEnvironment, [
      "HOME",
      "PATH",
      "CODEX_HOME",
      "XDG_CONFIG_HOME",
      "XDG_DATA_HOME",
      "XDG_STATE_HOME",
      "USER",
      "LOGNAME",
      "SHELL",
      "TMPDIR",
      "TEMP",
      "TMP",
      "LANG",
      "LC_ALL",
      "LC_CTYPE",
    ]);
  });
});
