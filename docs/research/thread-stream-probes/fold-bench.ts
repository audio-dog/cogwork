// Throwaway measurement of wayfinder ticket #1728: the time of the one fold for 1 MB of thread events.
//
//   node_modules/.bin/tsx docs/research/thread-stream-probes/fold-bench.ts
//
// One turn has a user message, reasoning, three tool calls with a result of 2.5 KB each, a reply of
// 20 text events, and the `harness.*` events of a turn. The sizes follow the numbers of ADR 0056.
import { foldThreadEvents, makeThreadFold } from "../../../packages/contracts/src/thread-fold.ts";

const megabyte = 1_000_000;
const result = "x".repeat(2_500);
const sentence = "The reply has sixty characters in each event of this stream. ";

const turnChunks = (turn: number) => {
  const operation = `op-${turn}`;
  const tools = [0, 1, 2].flatMap((tool) => [
    { type: "TOOL_CALL_START", toolCallId: `tool-${turn}-${tool}`, toolCallName: "Read" },
    { type: "TOOL_CALL_ARGS", toolCallId: `tool-${turn}-${tool}`, delta: `{"path":"src/file-${tool}.ts"}` },
    { type: "TOOL_CALL_END", toolCallId: `tool-${turn}-${tool}` },
    {
      type: "TOOL_CALL_RESULT",
      toolCallId: `tool-${turn}-${tool}`,
      messageId: `result-${turn}-${tool}`,
      content: result,
    },
  ]);
  const text = Array.from({ length: 20 }, () => ({
    type: "TEXT_MESSAGE_CONTENT",
    messageId: `reply-${turn}`,
    delta: sentence,
  }));
  return [
    [
      "session",
      {
        type: "CUSTOM",
        name: "harness.input.accepted",
        value: { inputId: `in-${turn}`, op: "prompt", message: `Question ${turn}` },
      },
    ],
    [
      operation,
      {
        type: "CUSTOM",
        name: "harness.input.applied",
        value: { inputId: `in-${turn}`, operationId: operation },
      },
    ],
    [operation, { type: "CUSTOM", name: "harness.operation.started", value: { operationId: operation } }],
    [operation, { type: "RUN_STARTED", runId: operation, threadId: "bench" }],
    [operation, { type: "REASONING_START", messageId: `think-${turn}` }],
    [operation, { type: "REASONING_MESSAGE_START", messageId: `think-${turn}`, role: "reasoning" }],
    [operation, { type: "REASONING_MESSAGE_CONTENT", messageId: `think-${turn}`, delta: sentence }],
    [operation, { type: "REASONING_MESSAGE_END", messageId: `think-${turn}` }],
    [operation, { type: "REASONING_END", messageId: `think-${turn}` }],
    ...tools.map((chunk) => [operation, chunk] as const),
    [operation, { type: "TEXT_MESSAGE_START", messageId: `reply-${turn}`, role: "assistant" }],
    ...text.map((chunk) => [operation, chunk] as const),
    [operation, { type: "TEXT_MESSAGE_END", messageId: `reply-${turn}` }],
    [operation, { type: "RUN_FINISHED", runId: operation, threadId: "bench", finishReason: "stop" }],
    [
      operation,
      {
        type: "CUSTOM",
        name: "harness.input.settled",
        value: { inputId: `in-${turn}`, outcome: "completed" },
      },
    ],
    [
      operation,
      {
        type: "CUSTOM",
        name: "harness.operation.finished",
        value: { operationId: operation, status: "completed" },
      },
    ],
  ] as const;
};

const events: Array<any> = [];
let bytes = 0;
let turns = 0;
while (bytes < megabyte) {
  turns += 1;
  for (const [operationId, chunk] of turnChunks(turns)) {
    const event = {
      cursor: `${events.length + 1}`,
      threadId: "bench",
      operationId,
      chunk: { ...chunk, timestamp: 1_800_000_000_000 + events.length },
    };
    bytes += JSON.stringify(event).length;
    events.push(event);
  }
}

const median = (values: Array<number>) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
const timed = (run: () => unknown) => {
  const start = performance.now();
  run();
  return performance.now() - start;
};

foldThreadEvents({ carried: [], events });
const whole = Array.from({ length: 7 }, () => timed(() => foldThreadEvents({ carried: [], events })));
const lastTen = events.slice(events.findIndex(({ operationId }) => operationId === `op-${turns - 9}`) - 1);
const window = Array.from({ length: 7 }, () =>
  timed(() => foldThreadEvents({ carried: [], events: lastTen })),
);
const live = makeThreadFold();
const perEvent = events.map((event) =>
  timed(() => {
    live.apply(event);
    live.timeline();
  }),
);

console.log(
  JSON.stringify(
    {
      events: events.length,
      megabytes: +(bytes / megabyte).toFixed(2),
      turns,
      messages: foldThreadEvents({ carried: [], events }).messages.length,
      foldAllMs: +median(whole).toFixed(1),
      foldLastTenTurnsMs: +median(window).toFixed(2),
      lastTenTurnsEvents: lastTen.length,
      liveApplyAndTimelineMs: {
        median: +median(perEvent).toFixed(3),
        p99: +perEvent.toSorted((a, b) => a - b)[Math.floor(perEvent.length * 0.99)].toFixed(3),
        max: +Math.max(...perEvent).toFixed(2),
        total: +perEvent.reduce((sum, value) => sum + value, 0).toFixed(0),
      },
    },
    null,
    2,
  ),
);
