import {
  ProcessProfileInput,
  ProcessProfileRequest,
  ProcessProfileRequestId,
  ProcessProfileResponse,
} from "@cogwork/process-diagnostics";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

const { Exited } = Data.taggedEnum<ChildProcessSpawner.ExitStatus>();
const encodeRequest = Schema.encodeEffect(Schema.fromJsonString(ProcessProfileRequest));
const decodeResponse = Schema.decodeEffect(Schema.fromJsonString(ProcessProfileResponse));

const spawnProfiledProcess = Effect.fn("spawnProfiledProcess")(function* () {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const path = yield* Path.Path;
  const entry = yield* path.fromFileUrl(new URL("./fixtures/profiled-process.ts", import.meta.url));
  return yield* spawner.spawn(
    ChildProcess.make(process.execPath, ["--import", "tsx", entry], {
      cwd: path.dirname(entry),
      stdin: "ignore",
      additionalFds: { fd3: { type: "input" }, fd4: { type: "output" } },
      env: { COGWORK_PROFILE_FD_TRANSPORT: "1" },
      extendEnv: true,
      forceKillAfter: "1 second",
    }),
  );
});

layer(NodeServices.layer, { excludeTestServices: true })("installProcessProfileIpc", (it) => {
  it.effect(
    "answers a profile request, then lets the process exit on SIGTERM",
    () =>
      Effect.gen(function* () {
        const directory = yield* (yield* FileSystem.FileSystem).makeTempDirectoryScoped();
        const child = yield* spawnProfiledProcess();
        const request = ProcessProfileRequest.make({
          requestId: ProcessProfileRequestId.make("request-1"),
          input: ProcessProfileInput.cases.CpuProfile.make({ directory, durationMillis: 1 }),
        });
        const line = yield* encodeRequest(request);
        yield* Stream.make(new TextEncoder().encode(`${line}\n`)).pipe(
          Stream.concat(Stream.never),
          Stream.run(child.getInputFd(3)),
          Effect.forkScoped,
        );
        const response = yield* child
          .getOutputFd(4)
          .pipe(Stream.decodeText(), Stream.splitLines, Stream.runHead, Effect.flatMap(Effect.fromOption));

        assert.strictEqual((yield* decodeResponse(response))._tag, "ProcessProfileCompleted");

        yield* child.kill({ killSignal: "SIGTERM", forceKillAfter: "3 seconds" });

        assert.deepStrictEqual(yield* child.exitStatus, Exited({ code: ChildProcessSpawner.ExitCode(130) }));
      }),
    { timeout: 30_000 },
  );
});
