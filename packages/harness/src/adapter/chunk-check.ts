import type { StreamChunk } from "@tanstack/ai";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { RunErrorCode } from "./error-code";

const isRunErrorCode = Schema.is(RunErrorCode);

const messageStarts: ReadonlySet<string> = new Set(["TEXT_MESSAGE_START", "REASONING_MESSAGE_START"]);

const messageIdOf = (chunk: StreamChunk) =>
  Predicate.hasProperty(chunk, "messageId") && Predicate.isString(chunk.messageId) ? chunk.messageId : null;

const repeatedIdFaults = (chunk: StreamChunk, index: number, chunks: ReadonlyArray<StreamChunk>) => {
  const id = messageIdOf(chunk);
  if (id === null) return [];
  const first = chunks.findIndex((earlier) => messageIdOf(earlier) === id);
  const isOfEarlierTurn = chunks.slice(first, index).some(({ type }) => type === "RUN_STARTED");
  const startsAgain =
    messageStarts.has(chunk.type) &&
    chunks.slice(first, index).some((earlier) => earlier.type === chunk.type && messageIdOf(earlier) === id);
  return isOfEarlierTurn || startsAgain ? [`${chunk.type} repeats the message id ${id}`] : [];
};

const errorFaults = (chunk: StreamChunk) => {
  if (chunk.type !== "RUN_ERROR") return [];
  return [
    ...(isRunErrorCode(chunk.code) ? [] : [`RUN_ERROR has the unknown code ${chunk.code}`]),
    ...(chunk.message.startsWith("[ede_diagnostic]") ? ["RUN_ERROR shows an internal text"] : []),
  ];
};

/** `chunks` holds each turn of one thread, in order, also the turns of different Harness processes. */
export const chunkFaults = (chunks: ReadonlyArray<StreamChunk>) =>
  chunks.flatMap((chunk, index) => [
    ...(chunk.timestamp === undefined ? [`${chunk.type} has no timestamp`] : []),
    ...repeatedIdFaults(chunk, index, chunks),
    ...errorFaults(chunk),
  ]);
