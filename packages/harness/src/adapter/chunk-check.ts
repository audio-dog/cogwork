import type { StreamChunk } from "@tanstack/ai";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { RunErrorCode } from "./error-code";

const isRunErrorCode = Schema.is(RunErrorCode);

const messageStarts: ReadonlySet<string> = new Set(["TEXT_MESSAGE_START", "REASONING_MESSAGE_START"]);

const messageIdOf = (chunk: StreamChunk) =>
  Predicate.hasProperty(chunk, "messageId") && Predicate.isString(chunk.messageId) ? chunk.messageId : null;

const messageStartOf = (chunk: StreamChunk) =>
  messageStarts.has(chunk.type) ? `${chunk.type} ${messageIdOf(chunk)}` : null;

const firstIndexByKey = (keys: ReadonlyArray<string | null>) =>
  new Map(keys.map((key, index) => [key, index] as const).reverse());

const turnStartsOf = (chunks: ReadonlyArray<StreamChunk>) =>
  chunks.flatMap(({ type }, index) => (type === "RUN_STARTED" ? [index] : []));

const errorFaults = (chunk: StreamChunk) => {
  if (chunk.type !== "RUN_ERROR") return [];
  return [
    ...(isRunErrorCode(chunk.code) ? [] : [`RUN_ERROR has the unknown code ${chunk.code}`]),
    ...(chunk.message.startsWith("[ede_diagnostic]") ? ["RUN_ERROR shows an internal text"] : []),
  ];
};

/** `chunks` holds each turn of one thread, in order, also the turns of different Harness processes. */
export const chunkFaults = (chunks: ReadonlyArray<StreamChunk>): ReadonlyArray<string> => {
  const turnStarts = turnStartsOf(chunks);
  const firstOfMessage = firstIndexByKey(chunks.map(messageIdOf));
  const firstOfStart = firstIndexByKey(chunks.map(messageStartOf));

  const repeatsMessage = (chunk: StreamChunk, index: number) => {
    const first = firstOfMessage.get(messageIdOf(chunk)) ?? index;
    const isOfEarlierTurn = turnStarts.some((start) => first < start && start <= index);
    const startsAgain = messageStarts.has(chunk.type) && firstOfStart.get(messageStartOf(chunk)) !== index;
    return messageIdOf(chunk) !== null && (isOfEarlierTurn || startsAgain);
  };

  return chunks.flatMap((chunk, index) => [
    ...(chunk.timestamp === undefined ? [`${chunk.type} has no timestamp`] : []),
    ...(repeatsMessage(chunk, index) ? [`${chunk.type} repeats the message id ${messageIdOf(chunk)}`] : []),
    ...errorFaults(chunk),
  ]);
};
