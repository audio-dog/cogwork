// PROTOTYPE (#1735), not for a pull request. One live Session: one fiber that
// owns one `Scope` with the token, the process, the connection, the reader,
// and one handle of the package session (PO-13, PO-16, PO-20).
import { randomUUID } from "node:crypto";

import type { AnyHarness, createHarnessHost } from "@tanstack/ai-harness";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { claudeDriver } from "./claude-driver";
import { codexDriver } from "./codex-driver";
import { cursorDriver } from "./cursor-driver";
import type { Fact, HarnessDriver, HarnessName, LaunchInputs } from "./driver";
import { commandLoop } from "./harness-interaction-commands";
import { descendantsOf, isAlive, type processRecords, signalPid } from "./harness-interaction-records";
import { applyFact, type Emit, endRequests, openRequest, updateEntry } from "./harness-interaction-requests";
import {
  type Command,
  derive,
  type EndReason,
  type InteractionConfig,
  type LiveSession,
  setView,
} from "./harness-interaction-state";
import { type HarnessProcess, stopProcess, stopSteps } from "./harness-process";

const drivers: Record<HarnessName, HarnessDriver> = {
  codex: codexDriver,
  claude: claudeDriver,
  cursor: cursorDriver,
};

export interface LiveDeps {
  readonly config: InteractionConfig;
  readonly host: ReturnType<typeof createHarnessHost>;
  readonly harness: AnyHarness;
  readonly registry: Map<string, LiveSession>;
  readonly emit: Emit;
  readonly runPromise: <A, E>(effect: Effect.Effect<A, E>) => Promise<A>;
  readonly spawner: ChildProcessSpawner.ChildProcessSpawner["Service"];
  readonly records: ReturnType<typeof processRecords>;
  readonly isShuttingDown: () => boolean;
}

export const makeLiveSession = (deps: LiveDeps) => {
  const { config, host, harness, registry, emit, runPromise, records } = deps;
  const facts = applyFact(emit, deps.spawner);
  const requests = openRequest(emit);
  const commands = commandLoop(emit);

  const idleWatcher = (live: LiveSession) =>
    Stream.concat(
      Stream.fromEffect(SubscriptionRef.get(live.state)),
      SubscriptionRef.changes(live.state),
    ).pipe(
      Stream.map((view) => view.hold),
      Stream.changes,
      Stream.switchMap((hold) =>
        hold === "keep" ? Stream.never : Stream.fromEffect(Effect.sleep(config.idleMs)),
      ),
      Stream.take(1),
      Stream.runDrain,
      Effect.as<EndReason>({ _tag: "idle" }),
    );

  const endLive = (live: LiveSession, ended: EndReason, harnessProcess: HarnessProcess) =>
    Effect.gen(function* () {
      const view = yield* SubscriptionRef.get(live.state);
      const items = view.background.map((item) => item.id);
      yield* endRequests(
        live,
        ended._tag === "process-ended" ? "the Harness process ended" : "the process was released",
      );
      let stop: unknown = null;
      let orphans: Array<number> = [];
      if (ended._tag === "process-ended") {
        live.connection?.onProcessEnded(ended.detail);
        // PO-41 change: the commands of the agent stay as OS processes after a
        // SIGKILL. The module stops each one that it saw below the process,
        // and each process below those now: a child can start after the look.
        const seen = [...live.descendants].filter(isAlive);
        const below = yield* Effect.forEach(seen, (pid) => descendantsOf(deps.spawner, pid));
        orphans = [...new Set([...seen, ...below.flatMap((pids) => [...pids])])];
        for (const pid of orphans) signalPid(pid, "SIGTERM");
        yield* Effect.sleep("1 second");
        for (const pid of orphans.filter(isAlive)) signalPid(pid, "SIGKILL");
      } else {
        // PO-33, PO-34: the close of the adapter, then SIGTERM, then SIGKILL.
        const started = Date.now();
        yield* Effect.promise(() => live.connection!.closeInput()).pipe(
          Effect.timeout("6 seconds"),
          Effect.ignore,
        );
        const closeInputMs = Date.now() - started;
        stop = { closeInputMs, ...(yield* stopProcess(harnessProcess, stopSteps)) };
      }
      const exit = yield* Deferred.await(harnessProcess.exit).pipe(Effect.timeoutOption("2 seconds"));
      if (!deps.isShuttingDown()) {
        // "The Harness process ended" is one event, with its reason (PO-40).
        emit(live.threadId, "cogwork.harness.process.ended", {
          reason: ended._tag === "idle" ? "idle" : ended.detail,
          exit: exit._tag === "Some" ? exit.value : null,
          lostBackground: ended._tag === "process-ended" ? items : [],
          stoppedBackground: ended._tag === "process-ended" ? [] : items,
          orphansStopped: orphans,
          stop,
        });
        yield* updateEntry(live, { hasProcess: false });
      }
      console.error(
        `[prototype] ${live.threadId} live Session ended: ${JSON.stringify({ ended, stop, orphans })}`,
      );
    });

  return (threadId: string, inputs: LaunchInputs, ready: Deferred.Deferred<LiveSession, unknown>) =>
    Effect.scoped(
      Effect.gen(function* () {
        const live: LiveSession = {
          threadId,
          driver: drivers[inputs.harness],
          inputs,
          state: yield* SubscriptionRef.make(
            derive({
              threadId,
              harness: inputs.harness,
              inputs,
              process: null,
              turn: null,
              requests: [],
              background: [],
            }),
          ),
          commands: yield* Queue.unbounded<Command>(),
          facts: yield* Queue.unbounded<Fact>(),
          requests: new Map(),
          descendants: new Set(),
          closed: yield* Deferred.make<void>(),
          closing: false,
        };
        registry.set(threadId, live);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (registry.get(threadId) === live) registry.delete(threadId);
          }).pipe(Effect.andThen(Deferred.succeed(live.closed, undefined))),
        );
        yield* Queue.take(live.facts).pipe(
          Effect.flatMap((fact) => facts(live, fact)),
          Effect.catchCause((cause) => Effect.logError("fact", cause)),
          Effect.forever,
          Effect.forkScoped,
        );

        // PO-50: the token of the Tool endpoint lives as long as the process.
        const token = randomUUID();
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => console.error(`[prototype] ${threadId} revoke token ${token.slice(0, 8)}`)),
        );

        const entry: any = yield* Effect.promise(() => host.sessions.get({ threadId })).pipe(
          Effect.orElseSucceed(() => undefined),
        );
        const resume =
          entry?.metadata?.harness === inputs.harness ? entry?.metadata?.nativeSessionId : undefined;
        const connection = yield* live.driver.connect({
          inputs,
          resume,
          env: { ...config.env, COGWORK_TOOL_TOKEN: token },
          sink: {
            threadId,
            fact: (fact) => void Queue.offerUnsafe(live.facts, fact),
            request: (request) => runPromise(requests(live, request)),
            wire: (direction, message) => {
              if (process.env.PROTOTYPE_WIRE === "1") {
                console.error(`[wire ${threadId}] ${direction} ${JSON.stringify(message).slice(0, 400)}`);
              }
            },
          },
        });
        live.connection = connection;
        // One reader for each connection, at all times (PO-16).
        yield* connection.messages.pipe(
          Stream.runForEach((message) => Effect.sync(() => connection.dispatch(message))),
          Effect.exit,
          Effect.tap((exit) =>
            Effect.sync(() =>
              connection.onProcessEnded(Exit.isSuccess(exit) ? "the output ended" : "the reader failed"),
            ),
          ),
          Effect.forkScoped,
        );
        const harnessProcess = yield* Deferred.await(connection.process).pipe(Effect.timeout("30 seconds"));
        live.process = harnessProcess;
        records.write(threadId, {
          pid: harnessProcess.pid,
          startedAt: harnessProcess.startedAt,
          harness: inputs.harness,
        });
        yield* Effect.addFinalizer(() => Effect.sync(() => records.write(threadId, undefined)));
        // A daemon stop: no write, the end of stdin, then SIGTERM, then SIGKILL (PO-42).
        yield* Effect.addFinalizer(() =>
          Effect.gen(function* () {
            if (yield* Deferred.isDone(harnessProcess.exit)) return;
            yield* harnessProcess.endInput;
            const result = yield* stopProcess(harnessProcess, stopSteps);
            console.error(`[prototype] ${threadId} stopped at shutdown: ${JSON.stringify(result)}`);
          }),
        );
        yield* Effect.promise(() => connection.start());

        // One handle of the package session for the full life (PO-16).
        live.session = yield* Effect.acquireRelease(
          Effect.promise(() => host.open(harness, { threadId })),
          (handle: any) =>
            Effect.promise(() => handle.close()).pipe(Effect.timeout("5 seconds"), Effect.ignore),
        );
        yield* setView(live, (view) => ({
          ...view,
          process: { pid: harnessProcess.pid, startedAt: harnessProcess.startedAt },
        }));
        yield* updateEntry(live, { harness: inputs.harness, inputs, hasProcess: true });
        emit(threadId, "cogwork.harness.process.started", {
          pid: harnessProcess.pid,
          harness: inputs.harness,
          resumed: resume ?? null,
        });
        yield* Deferred.succeed(ready, live);

        const ended = yield* Effect.raceAll([
          commands(live),
          Deferred.await(harnessProcess.exit).pipe(
            Effect.map((exit): EndReason => ({
              _tag: "process-ended",
              detail: exit._tag === "Exited" ? `exit code ${exit.code}` : `signal ${exit.signal}`,
            })),
          ),
          idleWatcher(live),
        ]);
        live.closing = true;
        yield* endLive(live, ended, harnessProcess);
      }),
    ).pipe(
      Effect.catchCause((cause) =>
        Deferred.failCause(ready, cause).pipe(Effect.andThen(Effect.logError("live Session", cause))),
      ),
    );
};
