import { AgUiEvent } from "@cogwork/contracts";
import { EventType, type StreamChunk } from "@tanstack/ai";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { HarnessError } from "./harness";

const decodeEvent = Schema.decodeUnknownOption(AgUiEvent);

export const toEvent = (chunk: StreamChunk) =>
  Option.getOrElse(decodeEvent(chunk), () => ({ type: chunk.type }));

export const messageFromUnknown = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return String(error);
};

const ErrorCauseLinks = Schema.Struct({
  code: Schema.optional(Schema.Unknown),
  error: Schema.optional(Schema.Unknown),
  rawEvent: Schema.optional(Schema.Unknown),
  cause: Schema.optional(Schema.Unknown),
});
const decodeErrorCauseLinks = Schema.decodeUnknownOption(ErrorCauseLinks);
const isMissingExecutableCode = Schema.is(Schema.Literals(["ENOENT", "EACCES"]));

export const hasMissingExecutableCause = (cause: unknown) => {
  const visited = new Set<unknown>();
  const visit = (cause: unknown): boolean => {
    if (visited.has(cause)) return false;
    visited.add(cause);
    return Option.match(decodeErrorCauseLinks(cause), {
      onNone: () => false,
      onSome: (links) =>
        isMissingExecutableCode(links.code) || [links.error, links.rawEvent, links.cause].some(visit),
    });
  };
  return visit(cause);
};

export const versionAtLeast = (actual: ReadonlyArray<number>, minimum: ReadonlyArray<number>) =>
  (actual.map((part, index) => Math.sign(part - (minimum[index] ?? 0))).find((part) => part !== 0) ?? 0) >= 0;

const fromThrown = (error: unknown) => {
  const message = messageFromUnknown(error);
  return new HarnessError({ reason: "turn", retryable: true, message });
};

const fromRunError = (chunk: Extract<StreamChunk, { type: EventType.RUN_ERROR }>) =>
  new HarnessError({ reason: "turn", retryable: true, message: chunk.message });

export const bridgeChat = (
  stream: AsyncIterable<StreamChunk>,
  onThrown: (error: unknown) => HarnessError = fromThrown,
  onRunError: (event: Extract<StreamChunk, { type: EventType.RUN_ERROR }>) => HarnessError = fromRunError,
) =>
  Stream.fromAsyncIterable(stream, onThrown).pipe(
    Stream.flatMap((chunk) =>
      chunk.type === EventType.RUN_ERROR
        ? Stream.concat(Stream.succeed(toEvent(chunk)), Stream.fail(onRunError(chunk)))
        : Stream.succeed(toEvent(chunk)),
    ),
  );
