import { setImmediate as nextTurnOfEventLoop, setTimeout as sleep } from "node:timers/promises";

import { type AdapterYieldChunk, EventType, type TextOptions, toolDefinition } from "@tanstack/ai";
import { defineHarness } from "@tanstack/ai-harness";
import * as Schema from "effect/Schema";

import { streamAdapter } from "./testing/scripted-adapter";

/**
 * The shape of one turn. The defaults are the averages of the Run events on the Control store of
 * the maintainer (`docs/research/thread-store-probes/control-store-size.sql`): 35 tool calls for
 * each Run, 70 `TOOL_CALL_ARGS` deltas for each call, an input of 1.3 KB and a result of 2.5 KB.
 */
export interface TurnShape {
  readonly toolCalls: number;
  readonly argumentBytes: number;
  readonly argumentDeltas: number;
  readonly resultBytes: number;
  readonly textBytes: number;
  readonly textSegments: number;
  readonly reasoningBytes: number;
  readonly deltaBytes: number;
  /** The wait between two deltas. With 0, the host merges each run of deltas into one record. */
  readonly deltaDelayMillis: number;
  /** The Claude Code adapter of TanStack AI puts the text so far in each text delta. */
  readonly cumulativeContent: boolean;
  /**
   * `harness`: the Harness ran each tool, and the adapter gives the call with its result, as a
   * Harness adapter does. `engine`: the TanStack AI engine runs a server tool after each model call.
   */
  readonly toolRunner: "harness" | "engine";
}

export const agentTurnShape: TurnShape = {
  toolCalls: 30,
  argumentBytes: 1300,
  argumentDeltas: 70,
  resultBytes: 2500,
  textBytes: 3000,
  textSegments: 6,
  reasoningBytes: 3000,
  deltaBytes: 20,
  deltaDelayMillis: 0,
  cumulativeContent: false,
  toolRunner: "harness",
};

const model = "scripted-model";

const sourceLines = [
  'import * as Effect from "effect/Effect";',
  "export const make = Effect.gen(function* () {",
  "  const sql = yield* SqlClient.SqlClient;",
  "  const rows = yield* sql`SELECT seq, record FROM thread_log_records WHERE log_id = ${logId}`;",
  "  if (rows.length === 0) return Option.none();",
  '\treturn { status: "completed", path: "packages/engine/src/thread-log-store.ts" };',
  "});",
  "// The owner writes a snapshot of the whole fold after `bytes` of new records.",
  "packages/engine/src/control-store.ts:404:export const controlStoreClientLayer = (storePath: string) =>",
  "The test passes: 75 cases, 0 failures. The next step is the projector of the turn rows.",
];

/** Text of `bytes` length with the quotes, tabs and line ends of source code, so JSON escapes it. */
function sourceText(seed: number, bytes: number) {
  const lines: Array<string> = [];
  for (let index = seed, length = 0; length < bytes; index += 7) {
    const line = `${index % 997}: ${sourceLines[index % sourceLines.length] ?? ""}`;
    lines.push(line);
    length += line.length + 1;
  }
  return lines.join("\n").slice(0, bytes);
}

function pieces(text: string, size: number) {
  const parts: Array<string> = [];
  for (let start = 0; start < text.length; start += size) parts.push(text.slice(start, start + size));
  return parts;
}

export const replyMarker = (turn: number) => `REPLY-MARK-${turn}`;
export const inputMarker = (turn: number, call: number) => `INPUT-MARK-${turn}-${call}`;
export const resultMarker = (turn: number, call: number) => `RESULT-MARK-${turn}-${call}`;

/**
 * A Harness gives each event from a subprocess, so the event loop turns between two events. With no
 * delay, a turn of the event loop takes the place of the wait: without it the stream is one chain
 * of microtasks, no timer fires, and the measurement of the event loop shows nothing.
 */
async function* paced<Chunk>(chunks: Iterable<Chunk>, delayMillis: number) {
  for (const chunk of chunks) {
    await (delayMillis > 0 ? sleep(delayMillis) : nextTurnOfEventLoop());
    yield chunk;
  }
}

function* textMessage(messageId: string, text: string, shape: TurnShape): Generator<AdapterYieldChunk> {
  yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant", model, timestamp: Date.now() };
  const sent = { content: "" };
  for (const delta of pieces(text, shape.deltaBytes)) {
    sent.content += delta;
    yield {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId,
      delta,
      model,
      timestamp: Date.now(),
      ...(shape.cumulativeContent ? { content: sent.content } : {}),
    };
  }
  yield { type: EventType.TEXT_MESSAGE_END, messageId, model, timestamp: Date.now() };
}

function* reasoning(messageId: string, text: string, shape: TurnShape): Generator<AdapterYieldChunk> {
  yield { type: EventType.REASONING_START, messageId, model, timestamp: Date.now() };
  yield {
    type: EventType.REASONING_MESSAGE_START,
    messageId,
    role: "reasoning",
    model,
    timestamp: Date.now(),
  };
  for (const delta of pieces(text, shape.deltaBytes)) {
    yield { type: EventType.REASONING_MESSAGE_CONTENT, messageId, delta, model, timestamp: Date.now() };
  }
  yield { type: EventType.REASONING_MESSAGE_END, messageId, model, timestamp: Date.now() };
  yield { type: EventType.REASONING_END, messageId, model, timestamp: Date.now() };
}

const toolName = "Edit";

interface ToolInput {
  readonly turn: number;
  readonly call: number;
  readonly file_path: string;
  readonly old_string: string;
  readonly new_string: string;
}

const resultOf = (turn: number, call: number, shape: TurnShape) =>
  `${resultMarker(turn, call)}\n${sourceText(turn * 41 + call, shape.resultBytes)}`;

function* toolRequest(turn: number, call: number, shape: TurnShape): Generator<AdapterYieldChunk> {
  const toolCallId = `toolu_${turn}_${call}`;
  const input: ToolInput = {
    turn,
    call,
    file_path: `packages/engine/src/${inputMarker(turn, call)}.ts`,
    old_string: sourceText(turn * 31 + call, shape.argumentBytes / 2),
    new_string: sourceText(turn * 37 + call, shape.argumentBytes / 2),
  };
  const encoded = JSON.stringify(input);
  yield { type: EventType.TOOL_CALL_START, toolCallId, toolCallName: toolName, model, timestamp: Date.now() };
  for (const delta of pieces(encoded, Math.ceil(encoded.length / shape.argumentDeltas))) {
    yield { type: EventType.TOOL_CALL_ARGS, toolCallId, delta, model, timestamp: Date.now() };
  }
  yield {
    type: EventType.TOOL_CALL_END,
    toolCallId,
    toolCallName: toolName,
    input,
    model,
    timestamp: Date.now(),
  };
}

function* toolCall(turn: number, call: number, shape: TurnShape): Generator<AdapterYieldChunk> {
  yield* toolRequest(turn, call, shape);
  yield {
    type: EventType.TOOL_CALL_RESULT,
    toolCallId: `toolu_${turn}_${call}`,
    messageId: `result_${turn}_${call}`,
    content: resultOf(turn, call, shape),
    model,
    timestamp: Date.now(),
  };
}

/** One turn as a Harness adapter gives it: the Harness ran each tool, so the turn ends with `stop`. */
function* agentTurn(turn: number, shape: TurnShape): Generator<AdapterYieldChunk> {
  const runId = `scripted-run-${turn}`;
  const callsForEachText = Math.max(1, Math.ceil(shape.toolCalls / Math.max(1, shape.textSegments - 1)));
  const segmentBytes = Math.ceil(shape.textBytes / shape.textSegments);
  yield { type: EventType.RUN_STARTED, runId, threadId: "scripted", model, timestamp: Date.now() };
  if (shape.reasoningBytes > 0) {
    yield* reasoning(`reasoning_${turn}`, sourceText(turn, shape.reasoningBytes), shape);
  }
  for (let call = 0; call < shape.toolCalls; call += 1) {
    if (call % callsForEachText === 0) {
      yield* textMessage(`text_${turn}_${call}`, sourceText(turn * 43 + call, segmentBytes), shape);
    }
    yield* toolCall(turn, call, shape);
  }
  yield* textMessage(
    `text_${turn}_reply`,
    `${replyMarker(turn)} ${sourceText(turn * 47, segmentBytes)}`,
    shape,
  );
  yield {
    type: EventType.RUN_FINISHED,
    runId,
    threadId: "scripted",
    finishReason: "stop",
    usage,
    model,
    timestamp: Date.now(),
  };
}

const usage = { promptTokens: 48_000, completionTokens: 2400, totalTokens: 50_400 };

/** One model call of a turn in which the engine runs the tools: one tool call, or the last text. */
function* engineStep(turn: number, call: number, shape: TurnShape): Generator<AdapterYieldChunk> {
  const runId = `scripted-run-${turn}-${call}`;
  const callsForEachText = Math.max(1, Math.ceil(shape.toolCalls / Math.max(1, shape.textSegments - 1)));
  const segmentBytes = Math.ceil(shape.textBytes / shape.textSegments);
  const isLast = call >= shape.toolCalls;
  yield { type: EventType.RUN_STARTED, runId, threadId: "scripted", model, timestamp: Date.now() };
  if (call === 0 && shape.reasoningBytes > 0) {
    yield* reasoning(`reasoning_${turn}`, sourceText(turn, shape.reasoningBytes), shape);
  }
  if (isLast) {
    yield* textMessage(
      `text_${turn}_reply`,
      `${replyMarker(turn)} ${sourceText(turn * 47, segmentBytes)}`,
      shape,
    );
  } else {
    if (call % callsForEachText === 0) {
      yield* textMessage(`text_${turn}_${call}`, sourceText(turn * 43 + call, segmentBytes), shape);
    }
    yield* toolRequest(turn, call, shape);
  }
  yield {
    type: EventType.RUN_FINISHED,
    runId,
    threadId: "scripted",
    finishReason: isLast ? "stop" : "tool_calls",
    usage,
    model,
    timestamp: Date.now(),
  };
}

function toolResultsOfTurn(options: TextOptions) {
  const lastUser = options.messages.findLastIndex(({ role }) => role === "user");
  return options.messages.slice(lastUser + 1).filter(({ role }) => role === "tool").length;
}

function agentAdapter(shape: TurnShape) {
  const turns = { count: 0 };
  return streamAdapter(model, (options) => {
    if (shape.toolRunner === "harness") {
      turns.count += 1;
      return paced(agentTurn(turns.count, shape), shape.deltaDelayMillis);
    }
    const call = toolResultsOfTurn(options);
    if (call === 0) turns.count += 1;
    return paced(engineStep(turns.count, call, shape), shape.deltaDelayMillis);
  });
}

const decodeCallOfInput = Schema.decodeUnknownSync(
  Schema.Struct({ turn: Schema.Number, call: Schema.Number }),
);

const editTool = (shape: TurnShape) =>
  toolDefinition({
    name: toolName,
    description: "Replace text in a file",
    inputSchema: {
      type: "object",
      properties: {
        turn: { type: "number" },
        call: { type: "number" },
        file_path: { type: "string" },
        old_string: { type: "string" },
        new_string: { type: "string" },
      },
    },
  }).server((input) => {
    const { turn, call } = decodeCallOfInput(input);
    return resultOf(turn, call, shape);
  });

export const agentHarness = (shape: TurnShape = agentTurnShape) =>
  defineHarness({
    name: "cogwork/measure",
    adapter: agentAdapter(shape),
    ...(shape.toolRunner === "engine" ? { tools: [editTool(shape)] } : {}),
  });

function* streamedReply(turn: number, deltas: number): Generator<AdapterYieldChunk> {
  const runId = `scripted-run-${turn}`;
  const messageId = `text_${turn}`;
  yield { type: EventType.RUN_STARTED, runId, threadId: "scripted", model, timestamp: Date.now() };
  yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant", model, timestamp: Date.now() };
  for (let index = 0; index < deltas; index += 1) {
    yield {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId,
      delta: `token ${index} of the reply. `,
      model,
      timestamp: Date.now(),
    };
  }
  yield { type: EventType.TEXT_MESSAGE_END, messageId, model, timestamp: Date.now() };
  yield {
    type: EventType.RUN_FINISHED,
    runId,
    threadId: "scripted",
    finishReason: "stop",
    usage: { promptTokens: 1000, completionTokens: deltas, totalTokens: 1000 + deltas },
    model,
    timestamp: Date.now(),
  };
}

/** A reply of `deltas` text deltas with a wait between two of them, as the log store prototype ran. */
export function streamingHarness(deltas: number, deltaDelayMillis: number) {
  const turns = { count: 0 };
  const adapter = streamAdapter(model, () => {
    turns.count += 1;
    const turn = turns.count;
    return (async function* () {
      for (const chunk of streamedReply(turn, deltas)) {
        const isDelta = chunk.type === EventType.TEXT_MESSAGE_CONTENT;
        if (isDelta && deltaDelayMillis > 0) await sleep(deltaDelayMillis);
        yield chunk;
      }
    })();
  });
  return defineHarness({ name: "cogwork/measure-stream", adapter });
}
