import { PassThrough } from "node:stream";

import { ProcessProfileRequest } from "@cogwork/process-diagnostics";
import { NodeStream } from "@effect/platform-node";
import { expect } from "@effect/vitest";
import {
  Deferred,
  Effect,
  Layer,
  ManagedRuntime,
  PlatformError,
  Sink,
  Stream,
  SubscriptionRef,
} from "effect";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";

import type { EngineCommand } from "./engine-command";
import {
  EngineSupervisor,
  type EngineSupervisorOptions,
  type EngineSupervisorService,
  layer as engineSupervisorLayer,
} from "./engine-supervisor";

export class FakeChild {
  readonly pid = 1234;
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  readonly signals: NodeJS.Signals[] = [];
  readonly killOptions: ChildProcess.KillOptions[] = [];
  readonly messages: unknown[] = [];
  unrefCount = 0;
  onSend: (message: unknown) => Effect.Effect<void, PlatformError.PlatformError> = () => Effect.void;
  private readonly exited = Deferred.makeUnsafe<ChildProcessSpawner.ExitCode>();
  private readonly profileResponses = new PassThrough();
  private referenced = true;
  readonly handle = ChildProcessSpawner.makeHandle({
    pid: ChildProcessSpawner.ProcessId(this.pid),
    stdin: Sink.drain,
    stdout: NodeStream.fromReadable({ evaluate: () => this.stdout }),
    stderr: NodeStream.fromReadable({ evaluate: () => this.stderr }),
    all: Stream.empty,
    exitCode: Deferred.await(this.exited),
    isRunning: Deferred.isDone(this.exited).pipe(Effect.map((done) => !done)),
    kill: (options) =>
      Effect.sync(() => {
        const signal = options?.killSignal ?? "SIGTERM";
        this.killOptions.push(options ?? {});
        this.beforeKill();
        this.signals.push(signal);
        if (signal === this.exitOnSignal) {
          this.close(0);
          return;
        }
        if (options?.forceKillAfter !== undefined) this.signals.push("SIGKILL");
      }).pipe(Effect.andThen(this.awaitExitAfterKill())),
    getInputFd: (fd) =>
      fd === 3
        ? Sink.forEachArray((chunks: ReadonlyArray<Uint8Array>) =>
            Effect.forEach(chunks, (bytes) => this.send(new TextDecoder().decode(bytes)), {
              discard: true,
            }),
          )
        : Sink.drain,
    getOutputFd: (fd) =>
      fd === 4 ? NodeStream.fromReadable({ evaluate: () => this.profileResponses }) : Stream.empty,
    unref: Effect.sync(() => {
      this.unrefCount += 1;
      this.referenced = false;
      return Effect.sync(() => {
        this.referenced = true;
      });
    }),
  });

  constructor(
    private readonly exitOnSignal: NodeJS.Signals | null = "SIGTERM",
    private readonly killFailure?: PlatformError.PlatformError,
  ) {}

  protected beforeKill() {}

  private awaitExitAfterKill() {
    if (this.killFailure) return Effect.fail(this.killFailure);
    if (this.exitOnSignal === null) return Effect.never;
    return Deferred.await(this.exited).pipe(Effect.asVoid);
  }

  close(code: number) {
    this.profileResponses.end();
    Deferred.doneUnsafe(this.exited, Effect.succeed(ChildProcessSpawner.ExitCode(code)));
  }

  respond(message: unknown) {
    this.profileResponses.write(`${JSON.stringify(message)}\n`);
  }

  closeProfileResponses() {
    this.profileResponses.end();
  }

  finalize() {
    return Deferred.isDone(this.exited).pipe(
      Effect.flatMap((exited) => (exited || !this.referenced ? Effect.void : Effect.never)),
    );
  }

  private send(text: string) {
    const message = Schema.decodeUnknownSync(ProcessProfileRequest)(JSON.parse(text));
    this.messages.push(message);
    return this.onSend(message);
  }
}

export const command: EngineCommand = { command: "tsx", args: ["daemon"], cwd: "/repo" };

interface TestSupervisorOptions extends EngineSupervisorOptions {
  readonly spawner: ChildProcessSpawner.ChildProcessSpawner["Service"];
}

export type SpawnChild = (command: ChildProcess.Command) => FakeChild;

export const options = (
  overrides: Partial<EngineSupervisorOptions> & {
    readonly spawn: SpawnChild;
  },
): TestSupervisorOptions => {
  const { spawn, ...supervisor } = overrides;
  return {
    command: () => command,
    environment: { PATH: "/usr/bin" },
    socketPath: "/tmp/test.sock",
    probe: () => Effect.succeed(false),
    awaitReachable: () => Effect.void,
    terminateTimeout: 0,
    forceKillTimeout: 0,
    ...supervisor,
    spawner: ChildProcessSpawner.make((childCommand) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          expect(ChildProcess.isStandardCommand(childCommand)).toBe(true);
          const child = spawn(childCommand);
          return { child, handle: child.handle };
        }),
        ({ child }) => child.finalize(),
      ).pipe(Effect.map(({ handle }) => handle)),
    ),
  };
};

export const supervisorTestLayer = (supervisorOptions: TestSupervisorOptions) => {
  const spawnerLayer = Layer.succeed(ChildProcessSpawner.ChildProcessSpawner, supervisorOptions.spawner);
  return engineSupervisorLayer(supervisorOptions).pipe(Layer.provide(spawnerLayer));
};

export const withSupervisor = async (
  supervisorOptions: TestSupervisorOptions,
  run: (
    runtime: ManagedRuntime.ManagedRuntime<EngineSupervisor, never>,
    supervisor: EngineSupervisorService,
  ) => Promise<void>,
  loggerLayer: Layer.Layer<never> = Layer.empty,
) => {
  const runtime = ManagedRuntime.make(Layer.merge(supervisorTestLayer(supervisorOptions), loggerLayer));
  const supervisor = runtime.runSync(EngineSupervisor);
  try {
    await run(runtime, supervisor);
  } finally {
    await runtime.dispose();
  }
};

export const currentStatus = (
  runtime: ManagedRuntime.ManagedRuntime<EngineSupervisor, never>,
  supervisor: EngineSupervisorService,
) => runtime.runPromise(SubscriptionRef.get(supervisor.status));

export const collectStatuses = (
  runtime: ManagedRuntime.ManagedRuntime<EngineSupervisor, never>,
  supervisor: EngineSupervisorService,
  count: number,
) =>
  runtime.runPromise(
    SubscriptionRef.changes(supervisor.status).pipe(
      Stream.take(count),
      Stream.runCollect,
      Effect.map(Array.from),
    ),
  );

export const yieldToSupervisor = (runtime: ManagedRuntime.ManagedRuntime<EngineSupervisor, never>) =>
  runtime.runPromise(Effect.yieldNow);

export const yieldUntil = (
  runtime: ManagedRuntime.ManagedRuntime<EngineSupervisor, never>,
  predicate: () => boolean,
) => runtime.runPromise(Effect.yieldNow.pipe(Effect.repeat({ until: predicate })));

export const crashChild = (child: FakeChild) => {
  child.stdout.end();
  child.stderr.end();
  child.close(1);
};
