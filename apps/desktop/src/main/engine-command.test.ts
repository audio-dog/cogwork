import * as NodePath from "@effect/platform-node/NodePath";
import { assert, describe, expect, it, layer } from "@effect/vitest";
import { Effect, Path } from "effect";

import { type EngineCommand, resolveEngineCommand, resolveEngineShutdownBudgets } from "./engine-command";

const socketPath = "/home/me/.cogwork/cogwork.sock";
const drainGraceSeconds = (command: EngineCommand) =>
  Number(command.args[command.args.indexOf("--drain-grace") + 1]);

describe("resolveEngineShutdownBudgets", () => {
  it("allows daemon drain to finish before supervisor termination", () => {
    const budgets = resolveEngineShutdownBudgets();

    expect(budgets.terminateTimeoutMillis).toBeGreaterThan(budgets.drainGraceSeconds * 1_000);
  });
});

layer(NodePath.layer)("resolveEngineCommand", (it) => {
  it.effect("starts development diagnostics before the CLI's tsx loader", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const baseDir = "/repo";
      const cliDir = path.join(baseDir, "apps", "cli");
      const command = resolveEngineCommand(path, { socketPath, packaged: false, baseDir });

      assert.strictEqual(command.command, "node");
      assert.deepStrictEqual(command.args, [
        "--report-on-fatalerror",
        "--diagnostic-dir=/home/me/.cogwork",
        "--heapsnapshot-near-heap-limit=3",
        path.join(cliDir, "node_modules", "tsx", "dist", "cli.mjs"),
        path.join(cliDir, "src", "main.ts"),
        "daemon",
        "--socket",
        socketPath,
        "--drain-grace",
        "5",
      ]);
      assert.strictEqual(command.cwd, cliDir);
    }),
  );

  it.effect("runs a bundled engine entry with node when packaged", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const baseDir = "/Applications/cogwork.app/Contents/Resources";
      const command = resolveEngineCommand(path, { socketPath, packaged: true, baseDir });

      assert.strictEqual(command.command, "node");
      assert.include(command.args, path.join(baseDir, "engine", "index.js"));
      assert.include(command.args, socketPath);
    }),
  );

  it.effect("honors node binary and engine entry overrides when packaged", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const command = resolveEngineCommand(path, {
        socketPath,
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
        socketPath,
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
        socketPath,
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
        socketPath,
        packaged: false,
        baseDir: "/repo",
        profiling: true,
      });

      assert.deepStrictEqual(command.args.slice(0, 5), [
        "--report-on-fatalerror",
        "--diagnostic-dir=/home/me/.cogwork",
        "--heapsnapshot-near-heap-limit=3",
        "--cpu-prof",
        "--heap-prof",
      ]);
    }),
  );
});
