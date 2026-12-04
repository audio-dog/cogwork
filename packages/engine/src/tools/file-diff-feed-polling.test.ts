import { assert, describe, it } from "@effect/vitest";
import type { ExecResult } from "@tanstack/ai-sandbox";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as MutableRef from "effect/MutableRef";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";

import { watchWorktreeDiffs } from "./file-diff-feed";
import {
  awaitTestEffect,
  decodeDiffValue,
  deniedWatcherLayer,
  deniedWatcherWithExecCalls,
  ExecCalls,
  fileDiffMaxBytes,
  gitFixtureEnvironment,
  isExternalDiffProbe,
  isGitDiffCommand,
  openSandbox,
  settleWhileAdvancingClock,
  takeAllCalls,
  withExecProbe,
} from "./file-diff-fixtures";
import { writeFile } from "./owned-tools";
import { resolveBaseSha, type WorktreeSandbox } from "./sandbox";

const releaseGate = (gate: PromiseWithResolvers<void>) =>
  Effect.sync(() => {
    gate.resolve();
  });

describe("file diff polling", { timeout: 30_000 }, () => {
  it.effect("keeps an older polling diff valid while its path stays dirty", () =>
    Effect.gen(function* () {
      const releaseDiff = Promise.withResolvers<void>();
      yield* Effect.addFinalizer(() => releaseGate(releaseDiff));
      const original = yield* openSandbox();
      const baseSha = yield* resolveBaseSha(original);
      yield* writeFile(original, { path: "seed.txt", content: "slow polling diff\n" });
      const pollCount = MutableRef.make(0);
      const diffCount = MutableRef.make(0);
      const secondPollCompleted = yield* Deferred.make<void>();
      const blockedPoll = Promise.withResolvers<never>();
      const noteSecondPoll = (current: number) => (result: ExecResult) => {
        if (current === 2) Deferred.doneUnsafe(secondPollCompleted, Effect.void);
        return result;
      };
      const exec: WorktreeSandbox["handle"]["process"]["exec"] = (command, options) => {
        if (!command.startsWith("git diff --name-only")) {
          return original.handle.process.exec(command, options);
        }
        const current = MutableRef.updateAndGet(pollCount, (count) => count + 1);
        if (current >= 3) return blockedPoll.promise;
        return original.handle.process.exec(command, options).then(noteSecondPoll(current));
      };
      const spawn: WorktreeSandbox["handle"]["process"]["spawn"] = (command, options) => {
        if (!isGitDiffCommand(command)) return original.handle.process.spawn(command, options);
        const current = MutableRef.updateAndGet(diffCount, (count) => count + 1);
        if (current === 2) return Promise.reject(new Error("temporary second diff failure"));
        return original.handle.process.spawn(command, options).then((process) => ({
          ...process,
          wait: () => process.wait().then((exitCode) => releaseDiff.promise.then(() => exitCode)),
        }));
      };
      const sandbox: WorktreeSandbox = {
        ...original,
        handle: {
          ...original.handle,
          process: { ...original.handle.process, exec, spawn },
        },
      };
      const fiber = yield* watchWorktreeDiffs(sandbox, baseSha).pipe(
        Stream.take(1),
        Stream.runHead,
        Effect.forkChild,
      );
      yield* awaitTestEffect(Deferred.await(secondPollCompleted));
      releaseDiff.resolve();

      const head = yield* awaitTestEffect(Fiber.join(fiber));
      if (Option.isNone(head)) return assert.fail("older polling diff was discarded");
      const value = yield* decodeDiffValue(head.value.value);
      assert.strictEqual(value.path, "seed.txt");
      assert.include(value.diff, "+slow polling diff");
    }).pipe(Effect.provide(deniedWatcherLayer)),
  );

  it.effect("keeps polling after a transient fallback diff failure", () =>
    Effect.gen(function* () {
      const original = yield* openSandbox();
      const baseSha = yield* resolveBaseSha(original);
      yield* writeFile(original, { path: "seed.txt", content: "changed after diff failure\n" });
      const failNextDiff = MutableRef.make(true);
      const spawn: WorktreeSandbox["handle"]["process"]["spawn"] = (command, options) => {
        if (
          isGitDiffCommand(command) &&
          command.endsWith("-- 'seed.txt'") &&
          MutableRef.getAndSet(failNextDiff, false)
        ) {
          return Promise.reject(new Error("temporary diff failure"));
        }
        return original.handle.process.spawn(command, options);
      };
      const sandbox: WorktreeSandbox = {
        ...original,
        handle: {
          ...original.handle,
          process: { ...original.handle.process, spawn },
        },
      };

      const head = yield* awaitTestEffect(
        watchWorktreeDiffs(sandbox, baseSha).pipe(Stream.take(1), Stream.runHead),
      );

      if (Option.isNone(head)) return assert.fail("fallback produced no diff event after retry");
      const value = yield* decodeDiffValue(head.value.value);
      assert.strictEqual(value.path, "seed.txt");
      assert.include(value.diff, "+changed after diff failure");
    }).pipe(Effect.provide(deniedWatcherLayer)),
  );

  it.effect("retries fallback batch setup after a transient failure", () =>
    Effect.gen(function* () {
      const original = yield* openSandbox();
      const baseSha = yield* resolveBaseSha(original);
      yield* writeFile(original, { path: "seed.txt", content: "changed after setup failure\n" });
      yield* writeFile(original, { path: "second.txt", content: "new after setup failure\n" });
      const probeAttempts = MutableRef.make(0);
      const retried = yield* Deferred.make<void>();
      const exec: WorktreeSandbox["handle"]["process"]["exec"] = (command, options) => {
        if (!isExternalDiffProbe(command)) return original.handle.process.exec(command, options);
        const attempt = MutableRef.updateAndGet(probeAttempts, (count) => count + 1);
        if (attempt > 1) {
          Deferred.doneUnsafe(retried, Effect.void);
          return original.handle.process.exec(command, options);
        }
        return Promise.reject(new Error("temporary external diff probe failure"));
      };
      const sandbox: WorktreeSandbox = {
        ...original,
        handle: {
          ...original.handle,
          process: { ...original.handle.process, exec },
        },
      };
      const stop = yield* Deferred.make<void>();
      const fiber = yield* watchWorktreeDiffs(sandbox, baseSha, Deferred.await(stop)).pipe(
        Stream.runDrain,
        Effect.forkChild,
      );

      yield* settleWhileAdvancingClock(Deferred.await(retried));
      yield* Deferred.succeed(stop, undefined);
      yield* settleWhileAdvancingClock(Fiber.join(fiber));

      assert.isAtLeast(MutableRef.get(probeAttempts), 2);
    }).pipe(Effect.provide(deniedWatcherLayer)),
  );

  it.effect("applies filtering, capping, and fingerprint dedupe to fallback events", () =>
    Effect.gen(function* () {
      const original = yield* openSandbox();
      yield* writeFile(original, { path: "packages/.gitignore", content: "dist/\n" });
      const commit = yield* Effect.promise(() =>
        original.handle.process.exec("git add -A && git commit -q -m ignore-fixture", {
          env: gitFixtureEnvironment,
        }),
      );
      assert.strictEqual(commit.exitCode, 0, commit.stderr);
      const baseSha = yield* resolveBaseSha(original);
      yield* writeFile(original, { path: "packages/dist/bundle.js", content: "ignored\n" });
      yield* writeFile(original, { path: "seed.txt", content: "a".repeat(fileDiffMaxBytes * 2) });
      const calls = yield* ExecCalls;
      const sandbox = yield* withExecProbe(original);
      const stop = yield* Deferred.make<void>();
      const fiber = yield* watchWorktreeDiffs(sandbox, baseSha, Deferred.await(stop)).pipe(
        Stream.runCollect,
        Effect.forkChild,
      );
      yield* awaitTestEffect(
        Stream.fromQueue(calls).pipe(
          Stream.filter((command) => command.startsWith("git diff --name-only")),
          Stream.take(2),
          Stream.runDrain,
        ),
      );
      yield* Deferred.succeed(stop, undefined);

      const events = [...(yield* Fiber.join(fiber))];
      assert.lengthOf(events, 1);
      const value = yield* decodeDiffValue(events[0]?.value);
      assert.strictEqual(value.path, "seed.txt");
      assert.isAtMost(Buffer.byteLength(value.diff), fileDiffMaxBytes);
    }).pipe(Effect.provide(deniedWatcherWithExecCalls)),
  );

  it.effect("debounces overlapping scheduled and final fallback polls by path", () =>
    Effect.gen(function* () {
      const original = yield* openSandbox();
      const baseSha = yield* resolveBaseSha(original);
      yield* writeFile(original, { path: "seed.txt", content: "changed during fallback\n" });
      const calls = yield* ExecCalls;
      const sandbox = yield* withExecProbe(original);
      const stop = yield* Deferred.make<void>();
      const fiber = yield* watchWorktreeDiffs(sandbox, baseSha, Deferred.await(stop)).pipe(
        Stream.runCollect,
        Effect.forkChild,
      );
      yield* awaitTestEffect(
        Stream.fromQueue(calls).pipe(
          Stream.filter((command) => command.startsWith("git diff --name-only")),
          Stream.take(1),
          Stream.runDrain,
        ),
      );
      yield* Deferred.succeed(stop, undefined);

      const events = [...(yield* Fiber.join(fiber))];
      const commands = [...(yield* takeAllCalls(calls))];
      assert.lengthOf(
        commands.filter((command) => command.startsWith("git diff --name-only")),
        1,
      );
      assert.lengthOf(
        commands.filter((command) => isGitDiffCommand(command) && command.endsWith("-- 'seed.txt'")),
        1,
      );
      assert.lengthOf(events, 1);
    }).pipe(Effect.provide(deniedWatcherWithExecCalls)),
  );
});
