// PROTOTYPE (#1735), not for a pull request. The Harness interaction module of
// ADR 0061: it owns the Harness process of a thread. A caller names a thread,
// never a process (PO-11).
import { randomUUID } from "node:crypto";

import { createHarnessHost, defineHarness } from "@tanstack/ai-harness";
import { defineAIPersistence } from "@tanstack/ai-persistence";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import * as FiberSet from "effect/FiberSet";
import * as Layer from "effect/Layer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Queue from "effect/Queue";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { ThreadIndexStore } from "../../src/thread-index-store";
import { ThreadLogStore } from "../../src/thread-log-store";
import type { HarnessRequest, LaunchInputs, RequestAnswer } from "./driver";
import { makeEmitters, sharedAdapter } from "./harness-interaction-adapter";
import { makeLiveSession } from "./harness-interaction-live";
import { isAlive, processRecords, signalPid } from "./harness-interaction-records";
import { recoverDecision } from "./harness-interaction-recovery";
import { openRequest, updateEntry } from "./harness-interaction-requests";
import {
  type Command,
  InteractionConfigService,
  InteractionError,
  type LiveSession,
  type Receipt,
  type SteerReceipt,
  type ThreadView,
} from "./harness-interaction-state";

export { InteractionConfigService } from "./harness-interaction-state";

export const make = Effect.gen(function* () {
  const config = yield* InteractionConfigService;
  const log = yield* ThreadLogStore;
  const sessions = yield* ThreadIndexStore;
  const sql = yield* SqlClient.SqlClient;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const runPromise = yield* FiberSet.makeRuntimePromise<never>();
  const fibers = yield* FiberMap.make<string>();
  const lifecycle = yield* Semaphore.make(1);
  const registry = new Map<string, LiveSession>();
  const continuing = new Set<string>();
  const records = processRecords(config.dataDir);
  let shuttingDown = false;
  const { emit, plugin } = makeEmitters();
  const recover = recoverDecision({ sql, continuing, registry });

  const harness = defineHarness({
    name: "cogwork/thread",
    adapter: sharedAdapter(registry, runPromise) as never,
    plugins: () => [plugin],
    durability: {
      recover: (ctx) =>
        runPromise(recover(ctx.session.threadId, { inputId: ctx.input.inputId, attempt: ctx.input.attempt })),
    },
  });
  const host = createHarnessHost({
    persistence: defineAIPersistence({ stores: { log, sessions } }),
    lifecycle: { closeIdleSessionsAfterMs: 60_000 },
  });
  const liveSession = makeLiveSession({
    config,
    host,
    harness,
    registry,
    emit,
    runPromise,
    spawner,
    records,
    isShuttingDown: () => shuttingDown,
  });

  const liveFor = (threadId: string, inputs: LaunchInputs) =>
    lifecycle.withPermits(1)(
      Effect.gen(function* () {
        const existing = registry.get(threadId);
        if (existing && !existing.closing) return existing;
        if (existing)
          yield* Deferred.await(existing.closed).pipe(Effect.timeout("15 seconds"), Effect.ignore);
        const ready = yield* Deferred.make<LiveSession, unknown>();
        yield* FiberMap.run(fibers, threadId, liveSession(threadId, inputs, ready));
        return yield* Deferred.await(ready).pipe(Effect.timeout("60 seconds"));
      }),
    );

  const command = <A, E>(threadId: string, make: (reply: Deferred.Deferred<A, E>) => Command) =>
    Effect.gen(function* () {
      const live = registry.get(threadId);
      if (!live || live.closing) return yield* Effect.fail(new InteractionError("no-live-session", threadId));
      const reply = yield* Deferred.make<A, E>();
      Queue.offerUnsafe(live.commands, make(reply));
      return yield* Deferred.await(reply).pipe(Effect.timeout("60 seconds"));
    });

  const send = (threadId: string, text: string, inputs: LaunchInputs, inputId: string = randomUUID()) =>
    Effect.gen(function* () {
      for (let attempt = 0; attempt < 2; attempt++) {
        const live = yield* liveFor(threadId, inputs);
        const reply = yield* Deferred.make<Receipt | "restart", InteractionError>();
        Queue.offerUnsafe(live.commands, { _tag: "Send", text, inputId, inputs, reply });
        const result = yield* Deferred.await(reply).pipe(Effect.timeout("60 seconds"));
        if (result !== "restart") return result;
        yield* Deferred.await(live.closed).pipe(Effect.timeout("15 seconds"), Effect.ignore);
      }
      return yield* Effect.fail(new InteractionError("failed", "the process did not restart"));
    });

  /** The log of a thread from a cursor, as a client follows it (SS-42). */
  const feed = (threadId: string, from: string | undefined, limitMs: number) =>
    Effect.promise(async () => {
      const handle: any = await host.open(harness, { threadId });
      const controller = new AbortController();
      const out: Array<unknown> = [];
      const timer = setTimeout(() => controller.abort(), limitMs);
      try {
        for await (const item of handle.events({ ...(from ? { from } : {}), signal: controller.signal }))
          out.push(item);
      } catch {
      } finally {
        clearTimeout(timer);
        await handle.close();
      }
      return out;
    });

  // --- The boot (PO-35, PO-40, PO-43) ---
  const boot = Effect.gen(function* () {
    const stopped: Array<unknown> = [];
    for (const [threadId, record] of Object.entries(records.read())) {
      const wasAlive = isAlive(record.pid);
      if (wasAlive) {
        signalPid(record.pid, "SIGTERM");
        yield* Effect.sleep("1 second");
        if (isAlive(record.pid)) signalPid(record.pid, "SIGKILL");
      }
      stopped.push({ threadId, pid: record.pid, wasAlive });
    }
    records.clear();
    const page: any = yield* Effect.promise(() => host.sessions.list({ withArchived: true }));
    const threads: Array<unknown> = [];
    for (const entry of (page.entries ?? page.items ?? []) as Array<any>) {
      if (entry.metadata?.hasProcess !== true) continue;
      const threadId = entry.threadId as string;
      const continues = entry.archived !== true && entry.metadata?.continueAfterRestart !== false;
      threads.push({ threadId, continues, archived: entry.archived === true });
      if (continues) {
        continuing.add(threadId);
        yield* liveFor(threadId, entry.metadata.inputs as LaunchInputs).pipe(
          Effect.catchCause((cause) =>
            Effect.sync(() => console.error(`[prototype] boot: ${threadId} did not start: ${String(cause).slice(0, 300)}`)),
          ),
        );
        emit(threadId, "cogwork.harness.process.ended", { reason: "the daemon stopped", atBoot: true });
      } else {
        const handle: any = yield* Effect.promise(() => host.open(harness, { threadId }));
        emit(threadId, "cogwork.harness.process.ended", { reason: "the daemon stopped", atBoot: true });
        yield* Effect.promise(() =>
          handle.updateIndexEntry((current: any) => ({
            metadata: { ...current?.metadata, hasProcess: false },
          })),
        );
        yield* Effect.sleep("500 millis");
        yield* Effect.promise(() => handle.close());
      }
    }
    return { recordedProcesses: stopped, threads };
  });

  // PO-42: a daemon stop closes the host with `recoverable: true`, then stops the processes.
  yield* Effect.addFinalizer(() =>
    Effect.gen(function* () {
      shuttingDown = true;
      const started = Date.now();
      yield* Effect.promise(() => host.close({ recoverable: true })).pipe(
        Effect.timeout("3 seconds"),
        Effect.ignore,
      );
      const hostClosedMs = Date.now() - started;
      yield* FiberMap.clear(fibers);
      console.error(
        `[prototype] daemon stop: host closed in ${hostClosedMs} ms, all stopped in ${Date.now() - started} ms`,
      );
    }),
  );

  return {
    send,
    steer: (threadId: string, text: string, inputId: string = randomUUID()) =>
      command<SteerReceipt, InteractionError>(threadId, (reply) => ({ _tag: "Steer", text, inputId, reply })),
    stop: (threadId: string) => command<void, never>(threadId, (reply) => ({ _tag: "Stop", reply })),
    answer: (threadId: string, requestId: string, answer: RequestAnswer) =>
      command<void, InteractionError>(threadId, (reply) => ({ _tag: "Answer", requestId, answer, reply })),
    markItem: (threadId: string, id: string, holds: boolean) =>
      command<void, never>(threadId, (reply) => ({ _tag: "MarkItem", id, holds, reply })),
    stopItem: (threadId: string, id: string) =>
      command<void, never>(threadId, (reply) => ({ _tag: "StopItem", id, reply })),
    /** A request of a Tool that waits for a person (PO-60). */
    request: (threadId: string, ask: Omit<HarnessRequest, "origin">) =>
      Effect.suspend(() => {
        const live = registry.get(threadId);
        return live
          ? openRequest(emit)(live, { ...ask, origin: "tool" })
          : Effect.fail(new InteractionError("no-live-session", threadId));
      }),
    release: (threadId: string, reason: string) =>
      command<void, never>(threadId, (reply) => ({ _tag: "Release", reason, reply })),
    view: (threadId: string) =>
      Effect.suspend(() => {
        const live = registry.get(threadId);
        return live
          ? Effect.map(SubscriptionRef.get(live.state), (value): ThreadView | null => value)
          : Effect.succeed(null);
      }),
    changes: (threadId: string) => {
      const live = registry.get(threadId);
      return live ? SubscriptionRef.changes(live.state) : Stream.empty;
    },
    /** Archive: the package archives the thread, and the process stops (PO-03). */
    archive: (threadId: string) =>
      Effect.gen(function* () {
        yield* Effect.promise(() => host.sessions.archive({ threadId }));
        if (registry.has(threadId))
          yield* command<void, never>(threadId, (reply) => ({ _tag: "Release", reason: "archive", reply }));
      }),
    /** Case 19 only: the archive flag with no release, so that a turn of an archived thread meets a daemon stop. */
    markArchived: (threadId: string) => Effect.promise(() => host.sessions.archive({ threadId })),
    feed,
    boot,
    setContinueAfterRestart: (threadId: string, value: boolean) =>
      Effect.suspend(() => {
        const live = registry.get(threadId);
        return live ? updateEntry(live, { continueAfterRestart: value }) : Effect.void;
      }),
    liveThreads: () => [...registry.keys()],
  };
});

export class HarnessInteraction extends Context.Service<HarnessInteraction, Effect.Success<typeof make>>()(
  "prototype/harness-interaction/HarnessInteraction",
) {}

export const layer = Layer.effect(HarnessInteraction, make);
