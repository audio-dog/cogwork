import type { ContentPart } from "@tanstack/ai/client";
import * as DateTime from "effect/DateTime";

import { cogworkPlugin, finalReplyChunk, inputTakenChunk, turnStoppedEvent } from "./cogwork-events";
import { ThreadCursor, type ThreadEvent, ThreadId } from "./thread-event";

const threadId = ThreadId.make("thread-1");

const startedAt = Date.UTC(2026, 11, 28, 9, 0, 0);
export const at = (second: number) => DateTime.toDateUtc(DateTime.makeUnsafe(startedAt + second * 1000));

type Chunk = ThreadEvent["chunk"];

const feedOf = (...groups: ReadonlyArray<readonly [operationId: string, chunks: ReadonlyArray<Chunk>]>) =>
  groups
    .flatMap(([operationId, chunks]) => chunks.map((chunk) => ({ chunk, operationId })))
    .map(({ chunk, operationId }, index) => ({
      cursor: ThreadCursor.make(`cursor-${index}`),
      threadId,
      operationId,
      chunk: { ...chunk, timestamp: startedAt + index * 1000 },
    }));

export const feed = (...turns: ReadonlyArray<ReadonlyArray<Chunk>>) =>
  feedOf(...turns.map((chunks, turn) => [`operation-${turn + 1}`, chunks] as const));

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
  readonly resumedFrom?: string;
  readonly plugin?: string;
  readonly name?: string;
  readonly value?: FactValue | string;
}

interface FactValue {
  readonly turnId?: string;
  readonly inputId?: string;
  readonly messageId?: string;
  readonly to?: string;
}

const custom = (name: string, value: HarnessValue | FactValue | string): Chunk => ({
  type: "CUSTOM",
  name,
  value,
});
const harness = (name: string, value: HarnessValue) => custom(name, value);

export const accepted = (inputId: string, message?: HarnessValue["message"]) =>
  harness("harness.input.accepted", { inputId, op: "prompt", message });
export const applied = (inputId: string, operationId = "operation-1") =>
  harness("harness.input.applied", { inputId, operationId });
export const rejected = (inputId: string, more: HarnessValue = {}) =>
  harness("harness.input.rejected", { inputId, reason: "busy", ...more });
export const settled = (inputId: string, outcome: string) =>
  harness("harness.input.settled", { inputId, outcome });
const started = (operationId: string) => harness("harness.operation.started", { operationId, kind: "chat" });
const finished = (operationId: string, status: string) =>
  harness("harness.operation.finished", { operationId, status });
const resumed = (operationId: string, resumedFrom: string) =>
  harness("harness.operation.resumed", { operationId, resumedFrom });
const pluginEvent = (plugin: string, name: string, value: FactValue | string) =>
  harness("harness.plugin.event", { plugin, name, value });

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

const firstTurnStart = [
  accepted("input-1", "List the files"),
  applied("input-1"),
  started("operation-1"),
  runStarted,
];
const firstTurnEnd = [runFinished, settled("input-1", "completed"), finished("operation-1", "completed")];

const turnChunks = [
  ...firstTurnStart,
  ...reasoning("reasoning-1", "I need a list"),
  ...toolCall("call-1", "README.md"),
  ...text("reply-1", "There is ", "one file."),
  ...firstTurnEnd,
];

export const turn = feed(turnChunks);

/** No chunk names the message of the tool call, and none names the first message of the Subagent. */
export const twoTurns = feed(turnChunks, [
  accepted("input-2", "Look in the folders"),
  applied("input-2", "operation-2"),
  { ...runStarted, runId: "run-2" },
  ...toolCall("call-2", "src"),
  subagentStarted("subagent-1"),
  ...ofSubagent("subagent-1", toolCall("call-3", "index.ts")),
  { type: "SUBAGENT_FINISHED", subagentRunId: "subagent-1" },
  { ...runFinished, runId: "run-2" },
  settled("input-2", "completed"),
]);

const runError: Chunk = {
  type: "RUN_ERROR",
  runId: "run-1",
  message: "The model is overloaded",
  code: "overloaded",
};
const secondRunStarted = { ...runStarted, runId: "run-2" };
const secondRunFinished = { ...runFinished, runId: "run-2" };

export const failedTurnThenTurn = feed(
  [
    ...firstTurnStart,
    ...toolCall("call-1", "README.md"),
    runError,
    settled("input-1", "failed"),
    finished("operation-1", "failed"),
  ],
  [
    accepted("input-2", "Try again"),
    applied("input-2", "operation-2"),
    started("operation-2"),
    secondRunStarted,
    ...toolCall("call-2", "src"),
    secondRunFinished,
    settled("input-2", "completed"),
    finished("operation-2", "completed"),
  ],
);

/** The model runs again after an error, in the same turn. No chunk names the message of the tool call. */
export const turnWithRetry = feed([
  ...firstTurnStart,
  ...text("reply-1", "I look"),
  runError,
  secondRunStarted,
  ...toolCall("call-1", "README.md"),
  secondRunFinished,
  settled("input-1", "completed"),
  finished("operation-1", "completed"),
]);

const cutTurn = (firstOutput: ReadonlyArray<Chunk>, secondOutput: ReadonlyArray<Chunk>) =>
  feed(
    [...firstTurnStart, ...firstOutput],
    [
      resumed("operation-2", "operation-1"),
      applied("input-1", "operation-2"),
      started("operation-2"),
      secondRunStarted,
      ...secondOutput,
      secondRunFinished,
      settled("input-1", "completed"),
      finished("operation-2", "completed"),
    ],
  );

const inputTaken = custom(inputTakenChunk, { inputId: "input-1" });

export const continuedTurn = cutTurn(
  [inputTaken, ...text("reply-1", "The first part."), runError, finished("operation-1", "interrupted")],
  text("reply-2", "The second part."),
);
export const continuedTurnAtItsResume = continuedTurn.slice(0, 11);

const outputWithSubagent = [
  ...text("reply-1", "I ask."),
  subagentStarted("subagent-1"),
  ...ofSubagent("subagent-1", [...toolCall("call-1", "ok"), ...text("child-1", "Found it")]),
];

/** The second operation uses the ids of the first one again, as a Harness that starts from the input can. */
export const turnThatRunsAgain = cutTurn(
  [custom("cogwork.note", "first"), ...outputWithSubagent],
  outputWithSubagent,
);
export const turnThatRunsAgainBeforeOutput = turnThatRunsAgain.slice(0, 19);

const stop = pluginEvent(cogworkPlugin, turnStoppedEvent, { turnId: "operation-1" });

const cancelledTurn = (whileRunning: ReadonlyArray<Chunk>) =>
  feedOf(
    ["operation-1", [...firstTurnStart, ...text("reply-1", "One file")]],
    ["session", whileRunning],
    ["operation-1", [settled("input-1", "aborted"), finished("operation-1", "cancelled")]],
  );

export const stoppedTurn = cancelledTurn([stop]);
export const turnCancelledByNoPerson = cancelledTurn([
  pluginEvent("other", turnStoppedEvent, { turnId: "operation-1" }),
]);

export const turnStoppedBeforeItsStart = feedOf(
  ["session", [accepted("input-1", "List the files"), stop]],
  ["operation-1", [applied("input-1"), settled("input-1", "aborted"), finished("operation-1", "cancelled")]],
);

/** The host settles an input before the end of its operation. A log can have the other order. */
export const turnThatSettlesLast = feed([
  ...firstTurnStart,
  finished("operation-1", "cancelled"),
  settled("input-1", "aborted"),
]);

export const turnWithNoOperationEnd = feed([
  ...firstTurnStart,
  ...text("reply-1", "One file"),
  subagentStarted("subagent-1"),
  ...ofSubagent("subagent-1", [runError]),
  settled("input-1", "aborted"),
]);

const twoTexts = [...text("reply-1", "One file."), ...toolCall("call-1", "ok"), ...text("reply-2", "Done.")];

/** The last text part is blank: a tool call splits the text of `reply-2`. */
export const turnWithTwoTexts = feed([
  ...firstTurnStart,
  ...twoTexts,
  ...toolCall("call-2", "ok"),
  ...text("reply-2", "\n"),
  ...firstTurnEnd,
]);
export const turnWithMarkedReply = feed([
  ...firstTurnStart,
  ...twoTexts,
  custom(finalReplyChunk, { messageId: "reply-1" }),
  ...firstTurnEnd,
]);

/** `RUN_FINISHED` ends a call of the model here, and the turn goes on. */
export const turnThatRuns = feed([
  ...firstTurnStart,
  ...toolCall("call-1", "ok"),
  { ...runFinished, finishReason: "tool_calls" },
  secondRunStarted,
  ...text("reply-1", "One"),
]);
export const turnBeforeItsRun = turnThatRuns.slice(0, 3);

export const steeredTurn = feedOf(
  ["operation-1", [...firstTurnStart, ...text("reply-1", "I look.")]],
  ["session", [accepted("input-2", "Only the folders")]],
  ["operation-1", [applied("input-2"), ...text("reply-2", "One folder."), settled("input-2", "completed")]],
);

export const turnsWithFacts = feedOf(
  ["operation-1", [...firstTurnStart, custom("cogwork.note", "in a turn")]],
  ["session", [stop, pluginEvent("other", "note", "no fact")]],
  ["operation-1", firstTurnEnd],
  ["session", [applied("input-0", "session"), pluginEvent(cogworkPlugin, "model-changed", { to: "opus" })]],
  ["operation-2", [accepted("input-2", "Look again"), applied("input-2", "operation-2")]],
);
