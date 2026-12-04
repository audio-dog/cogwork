import {
  ProcessProfileError,
  ProcessProfileRequest,
  ProcessProfileResponse,
} from "@cogwork/process-diagnostics";
import * as Cause from "effect/Cause";
import * as Data from "effect/Data";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import type * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";

import { maxOutputLineLength } from "./engine-supervisor-output";

const decodeProfileResponseLine = Schema.decodeUnknownOption(Schema.fromJsonString(ProcessProfileResponse));
export const encodeProfileRequestLine = Schema.encodeEffect(Schema.fromJsonString(ProcessProfileRequest));

interface ProfileLineState {
  readonly buffer: string;
  readonly dropping: boolean;
}

class OversizedProfileFrame extends Data.TaggedClass("OversizedProfileFrame") {}

type ProfileFrame = ProcessProfileResponse | OversizedProfileFrame;

const emptyProfileLine: ProfileLineState = { buffer: "", dropping: false };
const oversizedProfileFrame = new OversizedProfileFrame();

const appendProfileSegment = (state: ProfileLineState, segment: string): ProfileLineState => {
  if (state.dropping) return state;
  if (state.buffer.length + segment.length > maxOutputLineLength) return { buffer: "", dropping: true };
  return { buffer: `${state.buffer}${segment}`, dropping: false };
};

const completeProfileLine = (
  [current, output]: readonly [ProfileLineState, ReadonlyArray<ProfileFrame>],
  segment: string,
): readonly [ProfileLineState, ReadonlyArray<ProfileFrame>] => {
  const line = appendProfileSegment(current, segment);
  const response = line.dropping
    ? Option.some<ProfileFrame>(oversizedProfileFrame)
    : decodeProfileResponseLine(line.buffer.replace(/\r$/, ""));
  return [emptyProfileLine, Option.isSome(response) ? [...output, response.value] : output];
};

const decodeProfileChunk = (state: ProfileLineState, text: string) => {
  const segments = text.split("\n");
  const pending = segments.at(-1) ?? "";
  const complete = segments.slice(0, -1);
  const [next, responses] = complete.reduce<readonly [ProfileLineState, ReadonlyArray<ProfileFrame>]>(
    completeProfileLine,
    [state, []],
  );
  return [appendProfileSegment(next, pending), responses] as const;
};

export const profileResponseEffect = (
  response: ProcessProfileResponse,
): Effect.Effect<string, ProcessProfileError> =>
  ProcessProfileResponse.match(response, {
    ProcessProfileCompleted: ({ path }): Effect.Effect<string, ProcessProfileError> => Exit.succeed(path),
    ProcessProfileFailed: ({ message }): Effect.Effect<string, ProcessProfileError> =>
      Effect.fail(ProcessProfileError.make({ operation: "capture daemon profile", cause: message })),
  });

export const collectProfileResponses = (
  output: Stream.Stream<Uint8Array, unknown>,
  responses: Queue.Queue<ProcessProfileResponse>,
  closed: Deferred.Deferred<void>,
) =>
  output.pipe(
    Stream.decodeText(),
    Stream.mapAccum(() => emptyProfileLine, decodeProfileChunk),
    Stream.runForEach((frame) =>
      Predicate.isTagged(frame, "OversizedProfileFrame")
        ? Deferred.succeed(closed, undefined)
        : Queue.offer(responses, frame),
    ),
    Effect.catch((error) => Effect.logWarning("Engine profile response stream failed", { error })),
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) => Effect.logError("Engine profile response stream crashed", { cause }),
    ),
    Effect.ensuring(Deferred.succeed(closed, undefined)),
  );

export const sendProfileRequests = (
  requests: Queue.Queue<Uint8Array>,
  input: Sink.Sink<void, Uint8Array, never, unknown>,
  closed: Deferred.Deferred<void>,
) =>
  Stream.fromQueue(requests).pipe(
    Stream.run(input),
    Effect.catch((error) => Effect.logWarning("Engine profile request stream failed", { error })),
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) => Effect.logError("Engine profile request stream crashed", { cause }),
    ),
    Effect.ensuring(Deferred.succeed(closed, undefined)),
  );
