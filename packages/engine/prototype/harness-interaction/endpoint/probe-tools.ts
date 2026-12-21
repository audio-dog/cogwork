// PROTOTYPE, not for a pull request. The small Tools of the probe. Three have the shapes that the
// ticket names: one only reads (`thread-read`), one sets a state (`thread-mark`), and one starts a
// thing (`thread-start`). The others give one case each. This file does not name `effect/ai`.
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SynchronizedRef from "effect/SynchronizedRef";

import { CallingThread, defineTool, NoInput, ToolFailure } from "./cogwork-tool.ts";

const Mark = Schema.Literals(["wait", "needs-person", "none"]);

interface PendingQuestion {
  readonly id: string;
  readonly thread: string;
  readonly question: string;
  readonly answer: Deferred.Deferred<string>;
}

interface ProbeStateShape {
  readonly marks: SynchronizedRef.SynchronizedRef<ReadonlyMap<string, typeof Mark.Type>>;
  readonly started: SynchronizedRef.SynchronizedRef<ReadonlyArray<string>>;
  readonly questions: SynchronizedRef.SynchronizedRef<ReadonlyArray<PendingQuestion>>;
}

/** The state that the probe Tools change. In the daemon, the services of the Engine have this place. */
export class ProbeState extends Context.Service<ProbeState, ProbeStateShape>()(
  "@cogwork/probe/probe-tools/ProbeState",
) {}

export const probeStateLayer = Layer.effect(
  ProbeState,
  Effect.all({
    marks: SynchronizedRef.make<ReadonlyMap<string, typeof Mark.Type>>(new Map()),
    started: SynchronizedRef.make<ReadonlyArray<string>>([]),
    questions: SynchronizedRef.make<ReadonlyArray<PendingQuestion>>([]),
  }),
);

const reads = { readOnly: true, destructive: false, openWorld: false, idempotent: true };
const setsState = { readOnly: false, destructive: false, openWorld: false, idempotent: true };
const startsThing = { readOnly: false, destructive: false, openWorld: false, idempotent: false };
const writesOutside = { readOnly: false, destructive: true, openWorld: true, idempotent: false };

const threadRead = defineTool({
  name: "thread-read",
  description: "Read one thread of Cogwork. The result also names the thread that made this call.",
  input: Schema.Struct({ thread: Schema.String.annotate({ description: "The id of the thread to read." }) }),
  result: Schema.Struct({ thread: Schema.String, title: Schema.String, calledBy: Schema.String }),
  annotations: reads,
  repeat: "safe",
  handler: Effect.fn("thread-read")(function* ({ thread }) {
    const caller = yield* CallingThread;
    if (thread === "missing") {
      return yield* new ToolFailure({
        reason: "not-found",
        cause: "Cogwork has no thread with the id missing.",
        reached: "Nothing changed.",
      });
    }
    return { thread, title: `The title of ${thread}`, calledBy: `${caller.thread} (${caller.harness})` };
  }),
});

// A PNG of 64 by 64 pixels. Its left half is blue and its right half is yellow. No text names the
// colours, so an agent that names them got the image.
const attachmentPng =
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAT0lEQVR42u3PMQ0AMBADseNPOoXQ6TdLJuBqp7ZOJSAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICDw8wBm4Olat0NTZwAAAABJRU5ErkJggg==";

const threadAttachment = defineTool({
  name: "thread-attachment",
  description: "Read one attachment of a thread of Cogwork. The result has the attachment as an image.",
  input: Schema.Struct({ attachment: Schema.String }),
  result: Schema.Struct({ attachment: Schema.String, mimeType: Schema.String }),
  annotations: reads,
  repeat: "safe",
  handler: ({ attachment }) => Effect.succeed({ attachment, mimeType: "image/png" }),
  images: ({ mimeType }) => [
    { mimeType, data: Uint8Array.from(atob(attachmentPng), (character) => character.charCodeAt(0)) },
  ],
});

const threadMark = defineTool({
  name: "thread-mark",
  description:
    'Set the mark of the thread that makes this call. "wait": the thread waits for background work. "needs-person": the thread needs the person. "none": remove the mark. A second call with the same mark changes nothing.',
  input: Schema.Struct({ mark: Mark }),
  result: Schema.Struct({ thread: Schema.String, mark: Mark, changed: Schema.Boolean }),
  annotations: setsState,
  repeat: "safe",
  handler: Effect.fn("thread-mark")(function* ({ mark }) {
    const { thread } = yield* CallingThread;
    const { marks } = yield* ProbeState;
    const changed = yield* SynchronizedRef.modify(marks, (known) => [
      (known.get(thread) ?? "none") !== mark,
      new Map(known).set(thread, mark),
    ]);
    return { thread, mark, changed };
  }),
});

const threadStart = defineTool({
  name: "thread-start",
  description: "Start a new thread of Cogwork with one prompt. Each call starts one more thread.",
  input: Schema.Struct({ prompt: Schema.String }),
  result: Schema.Struct({ started: Schema.String, startedBy: Schema.String, threadsStarted: Schema.Finite }),
  annotations: startsThing,
  repeat: "once",
  handler: Effect.fn("thread-start")(function* () {
    const caller = yield* CallingThread;
    const { started } = yield* ProbeState;
    const all = yield* SynchronizedRef.updateAndGet(started, (known) => [
      ...known,
      `thread-${known.length + 1}`,
    ]);
    return { started: all[all.length - 1] ?? "", startedBy: caller.thread, threadsStarted: all.length };
  }),
});

const result = defineTool({
  name: "result",
  description: "Give the result of the Run of this thread.",
  input: Schema.Struct({ value: Schema.String }),
  result: Schema.Struct({ accepted: Schema.Boolean }),
  annotations: setsState,
  repeat: "safe",
  handler: () => Effect.succeed({ accepted: true }),
});

const askPerson = defineTool({
  name: "ask-person",
  description: "Ask the person one question, and wait for the answer of the person.",
  input: Schema.Struct({ question: Schema.String }),
  result: Schema.Struct({ answer: Schema.String }),
  annotations: setsState,
  repeat: "safe",
  handler: Effect.fn("ask-person")(function* ({ question }) {
    const { thread } = yield* CallingThread;
    const { questions } = yield* ProbeState;
    const answer = yield* Deferred.make<string>();
    yield* SynchronizedRef.update(questions, (known) => [
      ...known,
      { id: `question-${known.length + 1}`, thread, question, answer },
    ]);
    return { answer: yield* Deferred.await(answer) };
  }),
});

const waitSeconds = defineTool({
  name: "wait-seconds",
  description: "Wait for a number of seconds, then return. It changes nothing.",
  input: Schema.Struct({ seconds: Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 900 })) }),
  result: Schema.Struct({ waited: Schema.Finite }),
  annotations: reads,
  repeat: "safe",
  handler: ({ seconds }) => Effect.as(Effect.sleep(`${seconds} seconds`), { waited: seconds }),
});

const failWithRetry = defineTool({
  name: "fail-with-retry",
  description: "A Tool of the probe that always fails with a reason and a retry time.",
  input: NoInput,
  result: Schema.Struct({ never: Schema.Boolean }),
  annotations: reads,
  repeat: "safe",
  handler: () =>
    Effect.fail(
      new ToolFailure({
        reason: "rate-limited",
        cause: "GitHub refused the request: the rate limit of the installation is used up.",
        reached: "Nothing changed. The pull request has no new comment.",
        retryAfterSeconds: 120,
      }),
    ),
});

const outsideWrite = defineTool({
  name: "outside-write",
  description: "A Tool of the probe that writes one text to a system outside Cogwork.",
  input: Schema.Struct({ text: Schema.String }),
  result: Schema.Struct({ written: Schema.Boolean }),
  annotations: writesOutside,
  repeat: "safe",
  handler: () => Effect.succeed({ written: true }),
});

export const probeTools = [
  threadRead,
  threadAttachment,
  threadMark,
  threadStart,
  result,
  askPerson,
  waitSeconds,
  failWithRetry,
  outsideWrite,
];
