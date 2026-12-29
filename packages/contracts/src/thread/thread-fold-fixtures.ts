import type { ContentPart } from "@tanstack/ai/client";
import * as DateTime from "effect/DateTime";

import { ThreadCursor, type ThreadEvent, ThreadId } from "./thread-event";

const threadId = ThreadId.make("thread-1");

const startedAt = Date.UTC(2026, 11, 28, 9, 0, 0);
export const at = (second: number) => DateTime.toDateUtc(DateTime.makeUnsafe(startedAt + second * 1000));

type Chunk = ThreadEvent["chunk"];

export const feed = (...turns: ReadonlyArray<ReadonlyArray<Chunk>>) =>
  turns
    .flatMap((chunks, turn) => chunks.map((chunk) => ({ chunk, operationId: `operation-${turn + 1}` })))
    .map(({ chunk, operationId }, index) => ({
      cursor: ThreadCursor.make(`cursor-${index}`),
      threadId,
      operationId,
      chunk: { ...chunk, timestamp: startedAt + index * 1000 },
    }));

export const untimed = (chunks: ReadonlyArray<Chunk>) =>
  feed(chunks).map((event) => ({ ...event, chunk: { ...event.chunk, timestamp: undefined } }));

interface HarnessValue {
  readonly inputId?: string;
  readonly operationId?: string;
  readonly op?: string;
  readonly kind?: string;
  readonly message?: string | ReadonlyArray<ContentPart>;
  readonly reason?: string;
  readonly offered?: boolean;
  readonly outcome?: string;
  readonly status?: string;
}

const harness = (name: string, value: HarnessValue): Chunk => ({ type: "CUSTOM", name, value });

export const accepted = (inputId: string, message?: HarnessValue["message"]) =>
  harness("harness.input.accepted", { inputId, op: "prompt", message });
export const applied = (inputId: string) =>
  harness("harness.input.applied", { inputId, operationId: "operation-1" });
export const rejected = (inputId: string, more: HarnessValue = {}) =>
  harness("harness.input.rejected", { inputId, reason: "busy", ...more });
export const settled = (inputId: string, outcome: string) =>
  harness("harness.input.settled", { inputId, operationId: "operation-1", outcome });

export const runStarted: Chunk = { type: "RUN_STARTED", threadId, runId: "run-1" };
export const runFinished: Chunk = {
  type: "RUN_FINISHED",
  threadId,
  runId: "run-1",
  finishReason: "stop",
};

export const reasoning = (messageId: string, delta: string): ReadonlyArray<Chunk> => [
  { type: "REASONING_START", messageId },
  { type: "REASONING_MESSAGE_START", messageId, role: "reasoning" },
  { type: "REASONING_MESSAGE_CONTENT", messageId, delta },
  { type: "REASONING_MESSAGE_END", messageId },
  { type: "REASONING_END", messageId },
];

export const toolCall = (toolCallId: string, content: string): ReadonlyArray<Chunk> => [
  { type: "TOOL_CALL_START", toolCallId, toolCallName: "shell" },
  { type: "TOOL_CALL_ARGS", toolCallId, delta: '{"command":"ls"}' },
  { type: "TOOL_CALL_END", toolCallId },
  { type: "TOOL_CALL_RESULT", messageId: `${toolCallId}-result`, toolCallId, content, role: "tool" },
];

export const text = (messageId: string, ...deltas: ReadonlyArray<string>): ReadonlyArray<Chunk> => [
  { type: "TEXT_MESSAGE_START", messageId, role: "assistant" },
  ...deltas.map((delta) => ({ type: "TEXT_MESSAGE_CONTENT", messageId, delta })),
  { type: "TEXT_MESSAGE_END", messageId },
];

export const ofSubagent = (subagentRunId: string, chunks: ReadonlyArray<Chunk>) =>
  chunks.map((chunk) => ({ ...chunk, subagentRunId }));

export const subagentStarted = (subagentRunId: string): Chunk => ({
  type: "SUBAGENT_STARTED",
  subagentRunId,
  name: "explore",
});

const turnChunks = [
  accepted("input-1", "List the files"),
  applied("input-1"),
  harness("harness.operation.started", { operationId: "operation-1", kind: "turn" }),
  runStarted,
  ...reasoning("reasoning-1", "I need a list"),
  ...toolCall("call-1", "README.md"),
  ...text("reply-1", "There is ", "one file."),
  runFinished,
  harness("harness.operation.finished", { operationId: "operation-1", status: "completed" }),
  settled("input-1", "completed"),
];

export const turn = feed(turnChunks);

/** No chunk names the message of the tool call, and none names the first message of the Subagent. */
export const twoTurns = feed(turnChunks, [
  accepted("input-2", "Look in the folders"),
  applied("input-2"),
  { ...runStarted, runId: "run-2" },
  ...toolCall("call-2", "src"),
  subagentStarted("subagent-1"),
  ...ofSubagent("subagent-1", toolCall("call-3", "index.ts")),
  { type: "SUBAGENT_FINISHED", subagentRunId: "subagent-1" },
  { ...runFinished, runId: "run-2" },
  settled("input-2", "completed"),
]);
