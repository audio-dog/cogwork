import { ProcessProfileRequest, ProcessProfileResponse } from "@cogwork/process-diagnostics";
import { expect } from "@effect/vitest";
import {
  Cause,
  Data,
  Deferred,
  Effect,
  Layer,
  PlatformError,
  Queue,
  Sink,
  Stream,
  SubscriptionRef,
} from "effect";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";

import type { EngineCommand } from "./engine-command";
import {
  type EngineSupervisorOptions,
  type EngineSupervisorService,
  layer as engineSupervisorLayer,
} from "./engine-supervisor";

const { Exited } = Data.taggedEnum<ChildProcessSpawner.ExitStatus>();

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const decodeProfileRequest = Schema.decodeUnknownEffect(Schema.fromJsonString(ProcessProfileRequest));
const encodeProfileResponse = Schema.encodeEffect(Schema.fromJsonString(ProcessProfileResponse));

type SystemErrorReason = Data.TaggedEnum<{
  Unknown: Omit<ConstructorParameters<typeof PlatformError.SystemError>[0], "_tag">;
}>;
export const SystemErrorReason = Data.taggedEnum<SystemErrorReason>();

class FakeOutput {
  private readonly queue = Effect.runSync(Queue.make<Uint8Array, Cause.Done>());
  readonly stream = Stream.fromQueue(this.queue);

  write(text: string) {
    Queue.offerUnsafe(this.queue, encoder.encode(text));
  }

  offer(text: string) {
    return Queue.offer(this.queue, encoder.encode(text));
  }

  end(text = "") {
    if (text) this.write(text);
    Queue.endUnsafe(this.queue);
  }
}

export class FakeChild {
  readonly pid = 1234;
  readonly stdout = new FakeOutput();
  readonly stderr = new FakeOutput();
  readonly signals: ChildProcess.Signal[] = [];
  readonly killOptions: ChildProcess.KillOptions[] = [];
  readonly messages: ProcessProfileRequest[] = [];
  unrefCount = 0;
  onSend: (message: ProcessProfileRequest) => Effect.Effect<void, PlatformError.PlatformError> = () =>
    Effect.void;
  private readonly exited = Deferred.makeUnsafe<ChildProcessSpawner.ExitCode>();
  private readonly profileResponses = new FakeOutput();
  private referenced = true;
  private readonly reference = Effect.sync(() => {
    this.referenced = true;
  });
  readonly handle = ChildProcessSpawner.makeHandle({
    pid: ChildProcessSpawner.ProcessId(this.pid),
    stdin: Sink.drain,
    stdout: this.stdout.stream,
    stderr: this.stderr.stream,
    all: Stream.empty,
    exitCode: Deferred.await(this.exited),
    exitStatus: Deferred.await(this.exited).pipe(Effect.map((code) => Exited({ code }))),
    isRunning: Deferred.isDone(this.exited).pipe(Effect.map((done) => !done)),
    kill: (options) =>
      Effect.sync(() => {
        const signal = options?.killSignal ?? "SIGTERM";
        this.killOptions.push(options ?? {});
        this.beforeKill();
        this.signals.push(signal);
        if (signal === this.exitOnSignal) this.close(0);
        else if (options?.forceKillAfter !== undefined) this.signals.push("SIGKILL");
      }).pipe(Effect.andThen(this.awaitExitAfterKill())),
    getInputFd: (fd) =>
      fd === 3
        ? Sink.forEachArray((chunks: ReadonlyArray<Uint8Array>) =>
            Effect.forEach(chunks, (bytes) => this.send(decoder.decode(bytes)), {
              concurrency: 1,
              discard: true,
            }),
          )
        : Sink.drain,
    getOutputFd: (fd) => (fd === 4 ? this.profileResponses.stream : Stream.empty),
    unref: Effect.sync(() => {
      this.unrefCount += 1;
      this.referenced = false;
    }).pipe(Effect.map(() => this.reference)),
  });

  constructor(
    private readonly exitOnSignal: ChildProcess.Signal | null = "SIGTERM",
    private readonly killFailure?: PlatformError.PlatformError,
  ) {}

  protected beforeKill() {}

  private awaitExitAfterKill() {
    if (this.killFailure) return Effect.fail(this.killFailure);
    return Deferred.await(this.exited).pipe(Effect.asVoid);
  }

  close(code: number) {
    Deferred.doneUnsafe(this.exited, Effect.succeed(ChildProcessSpawner.ExitCode(code)));
    this.profileResponses.end();
  }

  respond(response: ProcessProfileResponse) {
    return encodeProfileResponse(response).pipe(
      Effect.orDie,
      Effect.flatMap((text) => this.profileResponses.offer(`${text}\n`)),
      Effect.asVoid,
    );
  }

  closeProfileResponses() {
    this.profileResponses.end();
  }

  finalize() {
    return this.referenced ? Deferred.await(this.exited).pipe(Effect.asVoid) : Effect.void;
  }

  private send(text: string) {
    return decodeProfileRequest(text).pipe(
      Effect.orDie,
      Effect.flatMap((message) => this.receive(message)),
    );
  }

  private receive(message: ProcessProfileRequest) {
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
      Effect.gen(function* () {
        expect(ChildProcess.isStandardCommand(childCommand)).toBe(true);
        const child = spawn(childCommand);
        yield* Effect.addFinalizer(() => child.finalize());
        return child.handle;
      }).pipe(Effect.uninterruptible),
    ),
  };
};

export const supervisorTestLayer = (
  supervisorOptions: TestSupervisorOptions,
  loggerLayer: Layer.Layer<never> = Layer.empty,
) => {
  const spawnerLayer = Layer.succeed(ChildProcessSpawner.ChildProcessSpawner, supervisorOptions.spawner);
  return engineSupervisorLayer(supervisorOptions).pipe(Layer.provide(spawnerLayer), Layer.merge(loggerLayer));
};

export const collectStatuses = (supervisor: EngineSupervisorService, count: number) =>
  SubscriptionRef.changes(supervisor.status).pipe(
    Stream.take(count),
    Stream.runCollect,
    Effect.map(Array.from),
    Effect.forkChild({ startImmediately: true }),
  );

export const yieldUntil = (predicate: () => boolean) =>
  Effect.yieldNow.pipe(Effect.repeat({ until: predicate }));

export const crashChild = (child: FakeChild) =>
  Effect.sync(() => {
    child.stdout.end();
    child.stderr.end();
    child.close(1);
  });
