// PROTOTYPE of wayfinder ticket #1728: one life of a daemon whose thread stream runs the Claude Code
// adapter. The CLI is the fake CLI of the live turn, or the real `claude`.

import {
  foldThreadEvents,
  type ThreadEvent,
  type ThreadEvents,
  ThreadFollowItem,
  ThreadFollowStart,
  ThreadId,
  type ThreadRequestAnswer,
  type ThreadTimeline,
} from "@cogwork/contracts";
import { bootControlStoreLayer, ThreadStore, ThreadStream } from "@cogwork/engine";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import { flow } from "effect/Function";
import * as Layer from "effect/Layer";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { claudeCodeThreadHarness } from "./thread-harness";

export const thread = ThreadId.make("claude-thread");

export const fakeClaude = `node ${new URL("./fixtures/fake-claude-live.mjs", import.meta.url).pathname}`;

const workFolder = (folder: string) => `${folder}/work`;

const daemonLayer = (folder: string, executable: string) =>
  ThreadStream.layer.pipe(
    Layer.provide(
      Layer.succeed(ThreadStream.ThreadHarness, {
        define: claudeCodeThreadHarness({ executable, model: "haiku", directory: workFolder(folder) }),
      }),
    ),
    Layer.provide(ThreadStore.layer),
    Layer.provide(bootControlStoreLayer(`${folder}/control.db`, { backupDirectory: `${folder}/backups` })),
    Layer.provide(NodeServices.layer),
  );

/** One life of a daemon on the stores in `folder`. The host stops when `effect` ends. */
export const onNewDaemon = <A, E>(
  folder: string,
  executable: string,
  effect: Effect.Effect<A, E, ThreadStream.ThreadStream>,
) => effect.pipe(Effect.provide(daemonLayer(folder, executable)));

export const temporaryFolder = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const folder = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-thread-stream-" });
  yield* fs.makeDirectory(workFolder(folder));
  return folder;
});

const Fact = Schema.Struct({
  name: Schema.String,
  value: Schema.Struct({
    inputId: Schema.optional(Schema.String),
    questionId: Schema.optional(Schema.String),
  }),
});
const decodeFact = Schema.decodeUnknownOption(Fact);

const TextDelta = Schema.Struct({ type: Schema.tag("TEXT_MESSAGE_CONTENT"), delta: Schema.String });
const decodeTextDelta = Schema.decodeUnknownOption(TextDelta);

const factOf = (item: ThreadFollowItem) =>
  ThreadFollowItem.guards.Event(item) ? decodeFact(item.event.chunk) : Option.none();

export const isFact = (name: string) => (item: ThreadFollowItem) =>
  Option.exists(factOf(item), (fact) => fact.name === name);

export const isSettled = (inputId: string) => (item: ThreadFollowItem) =>
  Option.exists(
    factOf(item),
    (fact) => fact.name === "harness.input.settled" && fact.value.inputId === inputId,
  );

/** True at the first text of the turn that took the input `inputId`. */
export const isFirstTextOf = (inputId: string) => {
  const seen = { applied: false };
  const applied = (item: ThreadFollowItem) =>
    Option.exists(
      factOf(item),
      (fact) => fact.name === "harness.input.applied" && fact.value.inputId === inputId,
    );
  return (item: ThreadFollowItem) => {
    seen.applied = seen.applied || applied(item);
    return seen.applied && isChunk("TEXT_MESSAGE_CONTENT")(item);
  };
};

export const isChunk = (type: string) => (item: ThreadFollowItem) =>
  ThreadFollowItem.guards.Event(item) && item.event.chunk.type === type;

export const isTextWith = (text: string) => (item: ThreadFollowItem) =>
  ThreadFollowItem.guards.Event(item) &&
  Option.exists(decodeTextDelta(item.event.chunk), ({ delta }) => delta.includes(text));

export const fromStart: ThreadFollowStart = ThreadFollowStart.cases.LastTurns.make({ turns: 1000 });

export const followUntil = (reached: (item: ThreadFollowItem) => boolean) =>
  Effect.flatMap(ThreadStream.ThreadStream, (stream) =>
    stream.follow(thread, fromStart).pipe(Stream.takeUntil(reached), Stream.runCollect),
  );

export function heldEvents(items: ReadonlyArray<ThreadFollowItem>): ThreadEvents {
  const [start] = items.filter(ThreadFollowItem.guards.Start);
  const events: ReadonlyArray<ThreadEvent> = items.flatMap((item) =>
    ThreadFollowItem.guards.Event(item) ? [item.event] : [],
  );
  return {
    carried: items.flatMap((item) => (ThreadFollowItem.guards.Carried(item) ? [item.event] : [])),
    events,
    after: start?.after ?? null,
    hasEarlier: start?.hasEarlier ?? false,
  };
}

export const timelineUntil = (reached: (item: ThreadFollowItem) => boolean) =>
  Effect.map(followUntil(reached), (items) => ({
    timeline: foldThreadEvents(heldEvents(items)),
    state: items.filter(ThreadFollowItem.guards.State).at(-1)?.state,
  }));

export const send = (inputId: string, text: string, delivery: "prompt" | "steer" = "prompt") =>
  Effect.flatMap(ThreadStream.ThreadStream, (stream) =>
    stream.send(thread, { inputId, text, delivery, media: [] }),
  );

export const turn = (inputId: string, text: string) =>
  send(inputId, text).pipe(Effect.andThen(timelineUntil(isSettled(inputId))));

/** True at the item number `count` for which `matches` is true. */
export const atMatch = (count: number, matches: (item: ThreadFollowItem) => boolean) => {
  const seen = { matches: 0 };
  return (item: ThreadFollowItem) => {
    seen.matches += matches(item) ? 1 : 0;
    return seen.matches === count;
  };
};

/** A turn that stops at request number `request` of the thread, and continues with `answer`. */
export const answeredTurn = Effect.fn("test.answeredTurn")(function* (
  inputId: string,
  text: string,
  request: number,
  answer: ThreadRequestAnswer,
) {
  const stream = yield* ThreadStream.ThreadStream;
  yield* send(inputId, text);
  const asked = yield* timelineUntil(atMatch(request, isFact("harness.question")));
  const [open] = asked.timeline.requests.filter(({ state }) => state === "open");
  yield* stream.answer(thread, open?.waitId ?? "", answer);
  const answered = yield* timelineUntil(isSettled(inputId));
  return { asked, answered };
});

type TimelineMessage = ThreadTimeline["messages"][number];

const jsonOf = flow(
  Schema.encodeOption(Schema.fromJsonString(Schema.Unknown)),
  Option.getOrElse(() => "undefined"),
);

const partOf = (part: TimelineMessage["parts"][number]) =>
  Match.value(part).pipe(
    Match.discriminators("type")({
      text: ({ content }) => `text: ${content}`,
      thinking: ({ content }) => `thinking: ${content}`,
      "tool-call": ({ name, state, input, output }) => `${name} ${state}: ${jsonOf(output ?? input)}`,
      "tool-result": ({ state, content }) =>
        `result ${state}: ${Predicate.isString(content) ? content : jsonOf(content)}`,
    }),
    Match.orElse(({ type }) => type),
  );

/** Each message of a timeline as its role and its parts, without ids and times. */
export const rolesAndPartsOf = (messages: ReadonlyArray<TimelineMessage>) =>
  messages.flatMap(({ role, parts }) => (role === "activity" ? [] : [[role, ...parts.map(partOf)]]));
