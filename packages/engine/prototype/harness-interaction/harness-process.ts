// PROTOTYPE (#1735), not for a pull request. The edge where a Harness process
// enters Effect: `ChildProcessSpawner` starts it with the working folder and
// the environment as explicit values (PO-21), and the scope of the live
// Session owns it (PO-20).
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";

import * as NodeStream from "@effect/platform-node/NodeStream";
import type * as Cause from "effect/Cause";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Queue from "effect/Queue";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import { recorderFor } from "./record";

export interface ProcessSpec {
  readonly command: string;
  readonly args: ReadonlyArray<string>;
  readonly cwd: string;
  readonly env: Record<string, string>;
}

export type ProcessExit =
  | { readonly _tag: "Exited"; readonly code: number }
  | { readonly _tag: "Signaled"; readonly signal: string };

export interface HarnessProcess {
  readonly pid: number;
  readonly startedAt: number;
  readonly stdout: Stream.Stream<Uint8Array, unknown>;
  readonly lines: Stream.Stream<string, unknown>;
  /** Write one chunk to stdin. It does nothing after the end of the input. */
  readonly write: (chunk: string | Uint8Array) => void;
  /** The end of stdin. */
  readonly endInput: Effect.Effect<void>;
  /** The true exit: the code, or the signal (PO-21). */
  readonly exit: Deferred.Deferred<ProcessExit>;
  readonly signal: (signal: NodeJS.Signals) => Effect.Effect<void>;
}

const encoder = new TextEncoder();

export const spawnHarness = (
  spec: ProcessSpec,
): Effect.Effect<HarnessProcess, unknown, Scope.Scope | ChildProcessSpawner.ChildProcessSpawner> =>
  Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const handle = yield* spawner.spawn(
      ChildProcess.make(spec.command, [...spec.args], {
        cwd: spec.cwd,
        env: spec.env,
        extendEnv: false,
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
        // The module runs its own stop order first (PO-34). This is the last
        // step of the scope, for a process that is still alive after it.
        forceKillAfter: "2 seconds",
      }),
    );
    const recorder = recorderFor(spec);
    const stdout = handle.stdout.pipe(
      Stream.tap((chunk) => Effect.sync(() => recorder?.inBytes(chunk))),
    );
    const input = yield* Queue.unbounded<Uint8Array, Cause.Done>();
    yield* Stream.fromQueue(input).pipe(Stream.run(handle.stdin), Effect.ignore, Effect.forkScoped);
    const exit = yield* Deferred.make<ProcessExit>();
    yield* handle.exitStatus.pipe(
      Effect.map((status): ProcessExit =>
        status._tag === "Exited"
          ? { _tag: "Exited", code: status.code }
          : { _tag: "Signaled", signal: status.signal },
      ),
      Effect.catch(() => Effect.succeed<ProcessExit>({ _tag: "Exited", code: -1 })),
      Effect.tap((value) => Effect.sync(() => recorder?.exit(value))),
      Effect.flatMap((value) => Deferred.succeed(exit, value)),
      Effect.forkScoped,
    );
    // Drain stderr so a full pipe does not block the Harness.
    yield* handle.stderr.pipe(Stream.runDrain, Effect.ignore, Effect.forkScoped);
    return {
      pid: handle.pid,
      startedAt: Date.now(),
      stdout,
      lines: stdout.pipe(Stream.decodeText(), Stream.splitLines),
      write: (chunk) => {
        const bytes = typeof chunk === "string" ? encoder.encode(chunk) : chunk;
        recorder?.outBytes(bytes);
        Queue.offerUnsafe(input, bytes);
      },
      endInput: Effect.asVoid(Queue.end(input)),
      exit,
      signal: (signal) => Effect.ignore(handle.kill({ killSignal: signal })),
    } satisfies HarnessProcess;
  });

/**
 * The stop order of PO-34, after the close of the adapter: wait for the
 * exit, then SIGTERM, then SIGKILL. Each step has a time limit.
 */
export const stopProcess = (process: HarnessProcess, steps: StopSteps) =>
  Effect.gen(function* () {
    const timings: Record<string, number> = {};
    const started = Date.now();
    const waitFor = (limit: Duration.Input) =>
      Deferred.await(process.exit).pipe(
        Effect.timeoutOption(limit),
        Effect.map((exit) => exit._tag === "Some"),
      );
    if (yield* waitFor(steps.afterClose)) {
      timings.closeMs = Date.now() - started;
      return { step: "close" as const, timings, exit: yield* Deferred.await(process.exit) };
    }
    yield* process.signal("SIGTERM");
    if (yield* waitFor(steps.afterTerm)) {
      timings.termMs = Date.now() - started;
      return { step: "SIGTERM" as const, timings, exit: yield* Deferred.await(process.exit) };
    }
    yield* process.signal("SIGKILL");
    yield* waitFor(steps.afterKill);
    timings.killMs = Date.now() - started;
    return {
      step: "SIGKILL" as const,
      timings,
      exit: yield* Deferred.await(process.exit).pipe(Effect.timeoutOption("1 second")),
    };
  });

export interface StopSteps {
  readonly afterClose: Duration.Input;
  readonly afterTerm: Duration.Input;
  readonly afterKill: Duration.Input;
}

export const stopSteps: StopSteps = {
  afterClose: Duration.seconds(2),
  afterTerm: Duration.millis(1500),
  afterKill: Duration.millis(500),
};

/**
 * The Claude Agent SDK starts the CLI itself through `spawnClaudeCodeProcess`,
 * and it needs a Node-shaped process at once. This facade is that shape. The
 * real process comes from `spawnHarness` a moment later, in the scope of the
 * live Session, and the facade pipes to it.
 */
export interface NodeShapedProcess {
  readonly stdin: PassThrough;
  readonly stdout: PassThrough;
  killed: boolean;
  exitCode: number | null;
  signalCode: NodeJS.Signals | null;
  kill: (signal: NodeJS.Signals) => boolean;
  on: (event: "exit" | "error", listener: (...args: Array<any>) => void) => void;
  once: (event: "exit" | "error", listener: (...args: Array<any>) => void) => void;
  off: (event: "exit" | "error", listener: (...args: Array<any>) => void) => void;
}

export const nodeShapedProcess = (
  run: (effect: Effect.Effect<void, never, Scope.Scope | ChildProcessSpawner.ChildProcessSpawner>) => void,
  spec: ProcessSpec,
  onStarted: (process: HarnessProcess) => void,
): NodeShapedProcess => {
  const emitter = new EventEmitter();
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  let started: HarnessProcess | undefined;
  const pendingSignals: Array<NodeJS.Signals> = [];
  const facade: NodeShapedProcess = {
    stdin,
    stdout,
    killed: false,
    exitCode: null,
    signalCode: null,
    kill: (signal) => {
      facade.killed = true;
      if (started) run(started.signal(signal));
      else pendingSignals.push(signal);
      return true;
    },
    on: (event, listener) => void emitter.on(event, listener),
    once: (event, listener) => void emitter.once(event, listener),
    off: (event, listener) => void emitter.off(event, listener),
  };
  run(
    Effect.gen(function* () {
      const process = yield* spawnHarness(spec);
      started = process;
      onStarted(process);
      for (const signal of pendingSignals.splice(0)) yield* process.signal(signal);
      yield* NodeStream.fromReadable<Uint8Array>({ evaluate: () => stdin }).pipe(
        Stream.runForEach((chunk) => Effect.sync(() => process.write(chunk))),
        Effect.andThen(process.endInput),
        Effect.ignore,
        Effect.forkScoped,
      );
      yield* process.stdout.pipe(
        Stream.runForEach((chunk) => Effect.sync(() => stdout.write(chunk))),
        Effect.ignore,
        Effect.ensuring(Effect.sync(() => stdout.end())),
        Effect.forkScoped,
      );
      const exit = yield* Deferred.await(process.exit);
      facade.exitCode = exit._tag === "Exited" ? exit.code : null;
      facade.signalCode = exit._tag === "Signaled" ? (exit.signal as NodeJS.Signals) : null;
      emitter.emit("exit", facade.exitCode, facade.signalCode);
    }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          emitter.emit("error", error instanceof Error ? error : new Error(String(error)));
          stdout.end();
        }),
      ),
    ),
  );
  return facade;
};
