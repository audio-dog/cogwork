import * as Net from "node:net";

import {
  makeLiveProcessProfiler,
  ProcessProfileError,
  ProcessProfileRequest,
  ProcessProfileResponse,
  type ProcessProfileResponse as ProcessProfileResponseValue,
} from "@cogwork/process-diagnostics";
import { NodeSink, NodeStream } from "@effect/platform-node";
import * as Cause from "effect/Cause";
import * as Config from "effect/Config";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

// `node:fs` reads a pipe on a worker thread, and a process cannot exit while that read waits for data.
const openProfileFdSockets = () =>
  Effect.try({
    try: () => ({
      requests: new Net.Socket({ fd: 3, readable: true, writable: false }),
      responses: new Net.Socket({ fd: 4, readable: false, writable: true }),
    }),
    catch: (cause) => ProcessProfileError.make({ operation: "open process profile transport", cause }),
  });

const decodeRequestLine = Schema.decodeOption(Schema.fromJsonString(ProcessProfileRequest));
const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));
const daemonProfileTimeout = "110 seconds";
const maxProfileRequestLineLength = 16_384;
const profileResponseSendTimeout = "5 seconds";

interface ProfileRequestLineState {
  readonly buffer: string;
  readonly dropping: boolean;
}

const emptyProfileRequestLine: ProfileRequestLineState = { buffer: "", dropping: false };

const appendProfileRequestSegment = (state: ProfileRequestLineState, segment: string) => {
  if (state.dropping) return state;
  if (state.buffer.length + segment.length > maxProfileRequestLineLength) {
    return { buffer: "", dropping: true };
  }
  return { buffer: `${state.buffer}${segment}`, dropping: false };
};

const decodeProfileRequestLine = (line: ProfileRequestLineState) =>
  line.dropping ? [] : Option.toArray(decodeRequestLine(line.buffer.replace(/\r$/, "")));

const decodeProfileRequestChunk = (state: ProfileRequestLineState, text: string) => {
  const segments = text.split("\n");
  const pending = segments.at(-1) ?? "";
  const complete = segments.slice(0, -1);
  const [next, requests] = complete.reduce<
    readonly [ProfileRequestLineState, ReadonlyArray<ProcessProfileRequest>]
  >(
    ([current, output], segment) =>
      [
        emptyProfileRequestLine,
        [...output, ...decodeProfileRequestLine(appendProfileRequestSegment(current, segment))],
      ] as const,
    [state, []],
  );
  return [appendProfileRequestSegment(next, pending), requests] as const;
};

const respondToProfileRequest = Effect.fn("ProcessProfileIpc.respond")(
  function* (
    profiler: Effect.Success<ReturnType<typeof makeLiveProcessProfiler>>,
    request: ProcessProfileRequest,
    sendResponse: (response: ProcessProfileResponseValue) => Effect.Effect<void, ProcessProfileError>,
  ) {
    const response = yield* profiler.capture(request.input).pipe(
      Effect.timeout(daemonProfileTimeout),
      Effect.catchTag("TimeoutError", (cause) =>
        ProcessProfileError.make({ operation: "capture daemon profile", cause }),
      ),
      Effect.match({
        onFailure: (error) =>
          ProcessProfileResponse.cases.ProcessProfileFailed.make({
            requestId: request.requestId,
            message: `${error.operation}: ${String(error.cause)}`,
          }),
        onSuccess: (path) =>
          ProcessProfileResponse.cases.ProcessProfileCompleted.make({
            requestId: request.requestId,
            path,
          }),
      }),
    );
    yield* sendResponse(response);
  },
  Effect.catch((error) => Effect.logError("Process profile request failed", { error })),
);

const installFdProfileTransport = Effect.fn("ProcessProfileIpc.installFdTransport")(function* () {
  const sockets = yield* Effect.acquireRelease(openProfileFdSockets(), ({ requests, responses }) =>
    Effect.sync(() => {
      requests.destroy();
      responses.destroy();
    }),
  );
  const responseQueue = yield* Queue.bounded<Uint8Array>(1);
  const responseTransportClosed = yield* Deferred.make<void>();
  const sendResponse = (response: ProcessProfileResponseValue) =>
    Effect.raceFirst(
      encodeJson(response).pipe(
        Effect.mapError((cause) =>
          ProcessProfileError.make({ operation: "send process profile response", cause }),
        ),
        Effect.flatMap((json) => Queue.offer(responseQueue, new TextEncoder().encode(`${json}\n`))),
        Effect.asVoid,
      ),
      Deferred.await(responseTransportClosed).pipe(
        Effect.flatMap(() =>
          ProcessProfileError.make({
            operation: "send process profile response",
            cause: "Profile response stream closed",
          }),
        ),
      ),
    ).pipe(
      Effect.timeout(profileResponseSendTimeout),
      Effect.catchTag("TimeoutError", (cause) =>
        ProcessProfileError.make({ operation: "send process profile response", cause }),
      ),
    );
  yield* Stream.fromQueue(responseQueue).pipe(
    Stream.run(
      NodeSink.fromWritable({
        evaluate: () => sockets.responses,
        onError: (cause) => ProcessProfileError.make({ operation: "send process profile response", cause }),
        endOnDone: true,
      }),
    ),
    Effect.catch((error) => Effect.logError("Process profile response stream failed", { error })),
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) => Effect.logError("Process profile response stream crashed", { cause }),
    ),
    Effect.ensuring(Deferred.succeed(responseTransportClosed, undefined)),
    Effect.forkScoped,
  );
  const profiler = yield* makeLiveProcessProfiler();
  yield* NodeStream.fromReadable({ evaluate: () => sockets.requests, closeOnDone: true }).pipe(
    Stream.decodeText(),
    Stream.mapAccum(() => emptyProfileRequestLine, decodeProfileRequestChunk),
    Stream.runForEach((request) => respondToProfileRequest(profiler, request, sendResponse)),
    Effect.catch((error) => Effect.logError("Process profile transport failed", { error })),
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) => Effect.logError("Process profile transport crashed", { cause }),
    ),
    Effect.forkScoped,
  );
});

export const installProcessProfileIpc = Effect.fn("ProcessProfileIpc.install")(function* () {
  const fdTransport = yield* Config.String("COGWORK_PROFILE_FD_TRANSPORT").pipe(Config.withDefault("0"));
  if (fdTransport !== "1") return;
  yield* installFdProfileTransport();
});
