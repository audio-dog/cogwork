import {
  type ThreadEvent,
  type ThreadEvents,
  ThreadFollowItem,
  ThreadFollowStart,
  type ThreadFailure,
  ThreadId,
  withEarlierTurns,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { EventType, type StreamChunk, type TextOptions } from "@tanstack/ai";
import { defineHarness } from "@tanstack/ai-harness";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import type * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";

import { bootControlStoreLayer } from "./control-store";
import { streamAdapter } from "./testing/scripted-adapter";
import * as ThreadStore from "./thread-store";
import * as ThreadStream from "./thread-stream";

export const thread = ThreadId.make("thread-1");

const firstTimestamp = 1_800_000_000_000;

/** The text of the last user message of a model call. */
const promptOf = (options: TextOptions) => {
  const content = options.messages.findLast(({ role }) => role === "user")?.content;
  return Predicate.isString(content) ? content : "";
};

const whenPromptHas = (prompt: string, word: string, chunks: ReadonlyArray<StreamChunk>) =>
  prompt.includes(word) ? chunks : [];

/**
 * A model that answers from the words of the prompt. Each chunk has a timestamp and each message
 * has an id of its own, as a real Harness adapter gives them.
 * - `slow`: the reply stops after its first part, until the test opens the gate of the prompt.
 * - `tool`: the reply has reasoning, a tool call with its result, and text.
 * - `fail`: the model call ends with `RUN_ERROR`.
 * - `fact`: the reply has a `CUSTOM` chunk of Cogwork, a Subagent with text, and an activity.
 */
export function scriptedModel() {
  const counter = { chunks: 0, calls: 0 };
  const gates = new Map<string, PromiseWithResolvers<void>>();
  const gateOf = (prompt: string) => {
    const gate = gates.get(prompt) ?? Promise.withResolvers<void>();
    gates.set(prompt, gate);
    return gate;
  };
  const stamp = (chunk: StreamChunk): StreamChunk => {
    counter.chunks += 1;
    return { ...chunk, timestamp: firstTimestamp + counter.chunks };
  };

  const text = (id: string, delta: string): ReadonlyArray<StreamChunk> => [
    { type: EventType.TEXT_MESSAGE_START, messageId: id, role: "assistant" },
    { type: EventType.TEXT_MESSAGE_CONTENT, messageId: id, delta },
    { type: EventType.TEXT_MESSAGE_END, messageId: id },
  ];

  const toolWork = (call: number): ReadonlyArray<StreamChunk> => [
    { type: EventType.REASONING_START, messageId: `reasoning-${call}` },
    { type: EventType.REASONING_MESSAGE_START, messageId: `reasoning-${call}`, role: "reasoning" },
    { type: EventType.REASONING_MESSAGE_CONTENT, messageId: `reasoning-${call}`, delta: "I need the file." },
    { type: EventType.REASONING_MESSAGE_END, messageId: `reasoning-${call}` },
    { type: EventType.REASONING_END, messageId: `reasoning-${call}` },
    { type: EventType.TOOL_CALL_START, toolCallId: `tool-${call}`, toolCallName: "read_file" },
    { type: EventType.TOOL_CALL_ARGS, toolCallId: `tool-${call}`, delta: '{"path":"a.ts"}' },
    { type: EventType.TOOL_CALL_END, toolCallId: `tool-${call}` },
    {
      type: EventType.TOOL_CALL_RESULT,
      toolCallId: `tool-${call}`,
      messageId: `tool-result-${call}`,
      content: '{"content":"export {}"}',
    },
  ];

  const cogworkFacts = (call: number): ReadonlyArray<StreamChunk> => [
    { type: EventType.CUSTOM, name: "cogwork.checkpoint", value: { ref: `refs/cogwork/${call}` } },
    { type: EventType.SUBAGENT_STARTED, subagentRunId: `sub-${call}`, name: "explore" },
    {
      type: EventType.TEXT_MESSAGE_START,
      messageId: `child-${call}`,
      role: "assistant",
      subagentRunId: `sub-${call}`,
    },
    {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId: `child-${call}`,
      delta: "The child found it.",
      subagentRunId: `sub-${call}`,
    },
    { type: EventType.TEXT_MESSAGE_END, messageId: `child-${call}`, subagentRunId: `sub-${call}` },
    { type: EventType.SUBAGENT_FINISHED, subagentRunId: `sub-${call}` },
  ];

  const untilOpen = (prompt: string) =>
    prompt.includes("slow")
      ? Stream.fromEffectDrain(Effect.promise(() => gateOf(prompt).promise))
      : Stream.empty;

  const reply = (options: TextOptions) => {
    counter.calls += 1;
    const call = counter.calls;
    const prompt = promptOf(options);
    const started: StreamChunk = { type: EventType.RUN_STARTED, runId: `run-${call}`, threadId: "scripted" };
    if (prompt.includes("fail")) {
      return Stream.fromIterable<StreamChunk>([
        started,
        { type: EventType.RUN_ERROR, message: "The model call failed.", code: "scripted" },
      ]);
    }
    return Stream.fromIterable<StreamChunk>([
      started,
      ...whenPromptHas(prompt, "tool", toolWork(call)),
      ...whenPromptHas(prompt, "fact", cogworkFacts(call)),
      ...whenPromptHas(prompt, "slow", text(`partial-${call}`, `partial reply to ${prompt}. `)),
    ]).pipe(
      Stream.concat(untilOpen(prompt)),
      Stream.concat(
        Stream.fromIterable<StreamChunk>([
          ...text(`reply-${call}`, `reply to ${prompt}`),
          {
            type: EventType.RUN_FINISHED,
            runId: `run-${call}`,
            threadId: "scripted",
            finishReason: "stop",
            usage: { promptTokens: 3, completionTokens: 5, totalTokens: 8 },
          },
        ]),
      ),
    );
  };

  return {
    adapter: streamAdapter("scripted-model", (options) =>
      Stream.suspend(() => reply(options)).pipe(Stream.map(stamp), Stream.toAsyncIterable),
    ),
    open: (prompt: string) => gateOf(prompt).resolve(),
  };
}

export type ScriptedModel = ReturnType<typeof scriptedModel>;

export const harnessLayer = (model: ScriptedModel) =>
  Layer.succeed(ThreadStream.ThreadHarness, {
    define: (plugin) =>
      defineHarness({ name: "cogwork/scripted", adapter: model.adapter, plugins: () => [plugin] }),
  });

export const threadStreamLayer = (storePath: string, model: ScriptedModel) =>
  ThreadStream.layer.pipe(
    Layer.provide(harnessLayer(model)),
    Layer.provide(ThreadStore.layer),
    Layer.provideMerge(bootControlStoreLayer(storePath, { backupDirectory: `${storePath}.backups` })),
    Layer.provide(NodeServices.layer),
  );

/** One life of a daemon on the store at `storePath`. The host stops when `effect` ends. */
export const onNewDaemon = <A, E>(
  storePath: string,
  model: ScriptedModel,
  effect: Effect.Effect<A, E, ThreadStream.ThreadStream | SqlClient.SqlClient>,
) => effect.pipe(Effect.provide(threadStreamLayer(storePath, model)));

const chunkIs = (fields: Schema.Struct.Fields) => Schema.is(Schema.Struct(fields));

export const isSettled = (inputId: string) => {
  const settled = chunkIs({
    name: Schema.tag("harness.input.settled"),
    value: Schema.Struct({ inputId: Schema.tag(inputId) }),
  });
  return (item: ThreadFollowItem) => ThreadFollowItem.guards.Event(item) && settled(item.event.chunk);
};

export const isTextOf = (messageId: string) => {
  const content = chunkIs({ type: Schema.tag("TEXT_MESSAGE_CONTENT"), messageId: Schema.tag(messageId) });
  return (item: ThreadFollowItem) => ThreadFollowItem.guards.Event(item) && content(item.event.chunk);
};

export const followUntil = (start: ThreadFollowStart, reached: (item: ThreadFollowItem) => boolean) =>
  Effect.flatMap(ThreadStream.ThreadStream, (stream) =>
    stream.follow(thread, start).pipe(Stream.takeUntil(reached), Stream.runCollect),
  );

export const fromStart: ThreadFollowStart = ThreadFollowStart.cases.LastTurns.make({ turns: 1000 });

/** What a client holds after the items of one `follow` call. */
export function heldEvents(items: ReadonlyArray<ThreadFollowItem>): ThreadEvents {
  const starts = items.filter(ThreadFollowItem.guards.Start);
  const carried = items.flatMap((item) => (ThreadFollowItem.guards.Carried(item) ? [item.event] : []));
  const events: ReadonlyArray<ThreadEvent> = items.flatMap((item) =>
    ThreadFollowItem.guards.Event(item) ? [item.event] : [],
  );
  return {
    carried,
    events,
    after: starts.at(0)?.after ?? null,
    hasEarlier: starts.at(0)?.hasEarlier ?? false,
  };
}

export const send = (inputId: string, text: string, delivery: "prompt" | "steer" = "prompt") =>
  Effect.flatMap(ThreadStream.ThreadStream, (stream) =>
    stream.send(thread, { inputId, text, delivery, media: [] }),
  );

export const turn = (inputId: string, text: string) =>
  send(inputId, text).pipe(Effect.andThen(followUntil(fromStart, isSettled(inputId))));

/** The events of a client after it read each earlier turn, two turns for each read. */
export const withEachEarlierTurn = Effect.fn("test.withEachEarlierTurn")(function* (
  held: ThreadEvents,
): Effect.fn.Return<ThreadEvents, ThreadFailure, ThreadStream.ThreadStream> {
  const { after } = held;
  if (!held.hasEarlier || after === null) return held;
  const stream = yield* ThreadStream.ThreadStream;
  const earlier = yield* stream.readEarlier(thread, after, 2);
  return yield* withEachEarlierTurn(withEarlierTurns(held, earlier));
});
