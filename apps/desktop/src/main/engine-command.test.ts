import * as NodePath from "@effect/platform-node/NodePath";
import { assert, describe, it, layer } from "@effect/vitest";
import { Effect, Path } from "effect";

import { type EngineCommand, resolveEngineCommand, resolveEngineShutdownBudgets } from "./engine-command";

const diagnosticsDirectory = "/home/me/.cogwork/cache/diagnostics";
const drainGraceSeconds = (command: EngineCommand) =>
  Number(command.args[command.args.indexOf("--drain-grace") + 1]);

describe("resolveEngineShutdownBudgets", () => {
  it("allows daemon drain to finish before supervisor termination", () => {
    const budgets = resolveEngineShutdownBudgets();

    assert.isAbove(budgets.terminateTimeoutMillis, budgets.drainGraceSeconds * 1_000);
  });
});

layer(NodePath.layer)("resolveEngineCommand", (it) => {
  it.effect("starts the daemon in the unpackaged engine process with the diagnostic flags", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const command = resolveEngineCommand(path, { diagnosticsDirectory, packaged: false, baseDir: "/repo" });

      assert.strictEqual(command.command, "node");
      assert.deepStrictEqual(command.args, [
        "--report-on-fatalerror",
        "--report-dir=/home/me/.cogwork/cache/diagnostics",
        "--diagnostic-dir=/home/me/.cogwork/cache/diagnostics",
        "--heapsnapshot-near-heap-limit=3",
        "--import",
        "tsx",
        "/repo/apps/cli/src/main.ts",
        "daemon",
        "--drain-grace",
        "5",
      ]);
      assert.strictEqual(command.cwd, "/repo/apps/cli");
    }),
  );

  it.effect("runs a bundled engine entry with node when packaged", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const command = resolveEngineCommand(path, {
        diagnosticsDirectory,
        packaged: true,
        baseDir: "/Applications/cogwork.app/Contents/Resources",
      });

      assert.strictEqual(command.command, "node");
      assert.include(command.args, "/Applications/cogwork.app/Contents/Resources/engine/index.js");
    }),
  );

  it.effect("honors node binary and engine entry overrides when packaged", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const command = resolveEngineCommand(path, {
        diagnosticsDirectory,
        packaged: true,
        baseDir: "/res",
        nodeBinary: "/opt/node/bin/node",
        engineEntry: "/opt/engine/main.js",
      });

      assert.strictEqual(command.command, "/opt/node/bin/node");
      assert.include(command.args, "/opt/engine/main.js");
    }),
  );

  it.effect("passes a custom drain grace through to the daemon", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const command = resolveEngineCommand(path, {
        diagnosticsDirectory,
        packaged: false,
        baseDir: "/repo",
        drainGraceSeconds: 30,
      });

      assert.strictEqual(drainGraceSeconds(command), 30);
      assert.strictEqual(resolveEngineShutdownBudgets(30).terminateTimeoutMillis, 35_000);
    }),
  );

  it.effect("passes the configured performance evidence workspace", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const command = resolveEngineCommand(path, {
        diagnosticsDirectory,
        packaged: true,
        baseDir: "/res",
        performanceWorkspace: "cogwork",
      });

      assert.include(command.args, "--performance-workspace");
      assert.include(command.args, "cogwork");
    }),
  );

  it.effect("enables continuous profiles in the diagnostics directory", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const command = resolveEngineCommand(path, {
        diagnosticsDirectory,
        packaged: false,
        baseDir: "/repo",
        profiling: true,
      });

      assert.deepStrictEqual(command.args.slice(0, 6), [
        "--report-on-fatalerror",
        "--report-dir=/home/me/.cogwork/cache/diagnostics",
        "--diagnostic-dir=/home/me/.cogwork/cache/diagnostics",
        "--heapsnapshot-near-heap-limit=3",
        "--cpu-prof",
        "--heap-prof",
      ]);
    }),
  );
});
