import { assert, describe, it } from "@effect/vitest";
import { EventType, type StreamChunk } from "@tanstack/ai";
import type * as Cause from "effect/Cause";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import { ExitCode, type ExitStatus } from "effect/process/ChildProcessSpawner";
import * as Queue from "effect/Queue";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import { TestClock } from "effect/testing";

import {
  type ConnectInput,
  type HarnessConnection,
  type HarnessProcess,
  MessageAnswer,
  type Turn,
} from "./adapter-contract";
import { chunkFaults } from "./chunk-check";
import type { LaunchInput } from "./launch-input";
import { makeScriptedAdapter } from "./scripted-adapter-fixtures";

const { Exited } = Data.taggedEnum<ExitStatus>();

const launchInput: LaunchInput = {
  harness: "claude",
  account: { id: "work", folder: null, binaryPath: null, launchArguments: [], variables: {} },
  folder: "/projects/cogwork",
  folders: [],
  environment: {},
  cogworkEntry: null,
  model: null,
  readsPersonSettings: false,
};

const connectInput: ConnectInput = {
  launchInput,
  nativeHandle: null,
  startProcess: () => Effect.die(new Error("the scripted adapter started a process")),
  onNativeHandle: () => Effect.void,
};

const turnOf = (runId: string, signal = new AbortController().signal): Turn => ({
  runId,
  threadId: "thread",
  inputId: `input-${runId}`,
  text: "Hello",
  signal,
});

const messageChunks = (messageId: string): ReadonlyArray<StreamChunk> => [
  { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant", timestamp: 1 },
  { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: "Hi", timestamp: 2 },
  { type: EventType.TEXT_MESSAGE_END, messageId, timestamp: 3 },
];

const typesOf = (chunks: ReadonlyArray<StreamChunk>) => chunks.map(({ type }): string => type);

const messageTypes = ["TEXT_MESSAGE_START", "TEXT_MESSAGE_CONTENT", "TEXT_MESSAGE_END"];

const readMessages = Effect.fn("test.readMessages")(function* (connection: HarnessConnection) {
  const answers = yield* Queue.unbounded<MessageAnswer>();
  yield* connection.messages.pipe(
    Stream.mapEffect(connection.receive),
    Stream.runForEach((answer) => Queue.offer(answers, answer)),
    Effect.forkScoped,
  );
  return answers;
});

const connected = Effect.fn("test.connected")(function* () {
  const scripted = yield* makeScriptedAdapter();
  const connection = yield* scripted.adapter.connect(connectInput);
  const answers = yield* readMessages(connection);
  return { connection, answers, script: yield* scripted.nextConnection };
});

describe("the scripted adapter", () => {
  it.effect("[CS-03] runs turns with no process", () =>
    Effect.gen(function* () {
      const { connection, script } = yield* connected();
      yield* script.answerTurn(messageChunks("m1"));
      yield* script.answerTurn(messageChunks("m2"));
      const first = yield* Stream.runCollect(connection.runTurn(turnOf("run-1")));
      const second = yield* Stream.runCollect(connection.runTurn(turnOf("run-2")));

      assert.deepStrictEqual(typesOf(first), ["RUN_STARTED", ...messageTypes, "RUN_FINISHED"]);
      assert.deepInclude(first[0], { runId: "run-1" });
      assert.deepInclude(second.at(-1), { type: EventType.RUN_FINISHED, runId: "run-2" });
      assert.deepStrictEqual(
        (yield* script.turns).map(({ runId }) => runId),
        ["run-1", "run-2"],
      );
    }),
  );

  it.effect("holds a turn until the test releases it", () =>
    Effect.gen(function* () {
      const { connection, script } = yield* connected();
      const seen = yield* Queue.unbounded<StreamChunk>();
      const turn = yield* connection.runTurn(turnOf("run-1")).pipe(
        Stream.runForEach((chunk) => Queue.offer(seen, chunk)),
        Effect.forkScoped,
      );
      yield* script.emitChunks(messageChunks("m1"));
      const held = yield* Queue.takeN(seen, 4);
      assert.deepStrictEqual(typesOf(held), ["RUN_STARTED", ...messageTypes]);

      yield* script.answerTurn(messageChunks("m2"));
      yield* Fiber.join(turn);
      assert.deepStrictEqual(typesOf(yield* Queue.takeAll(seen)), [...messageTypes, "RUN_FINISHED"]);
    }),
  );

  it.effect("ends an aborted turn with no last chunk", () =>
    Effect.gen(function* () {
      const { connection, script } = yield* connected();
      const turnScope = yield* Scope.make();
      const signal = yield* Scope.provide(Effect.abortSignal, turnScope);
      const turn = yield* connection.runTurn(turnOf("run-1", signal)).pipe(
        Stream.tap(({ type }) =>
          type === "TEXT_MESSAGE_END" ? Scope.close(turnScope, Exit.void) : Effect.void,
        ),
        Stream.runCollect,
        Effect.forkScoped,
      );
      yield* script.emitChunks(messageChunks("m1"));

      assert.deepStrictEqual(typesOf(yield* Fiber.join(turn)), ["RUN_STARTED", ...messageTypes]);
    }),
  );

  it.effect("[MA-413] gives the code process-ended when the connection ends during a turn", () =>
    Effect.gen(function* () {
      const { connection, script } = yield* connected();
      yield* script.emitChunks(messageChunks("m1"));
      yield* script.end;
      const chunks = yield* Stream.runCollect(connection.runTurn(turnOf("run-1")));

      assert.deepInclude(chunks.at(-1), { type: EventType.RUN_ERROR, code: "process-ended" });
      assert.deepStrictEqual(chunkFaults(chunks), []);
    }),
  );

  it.effect("answers a message between turns with what the test gives", () =>
    Effect.gen(function* () {
      const { answers, script } = yield* connected();
      const fact = MessageAnswer.Fact({ name: "title", value: "Fix the build" });
      yield* script.sendBetweenTurns(fact);
      yield* script.sendBetweenTurns(MessageAnswer.HarnessStartedTurn({}));

      assert.deepStrictEqual(yield* Queue.takeN(answers, 2), [fact, MessageAnswer.HarnessStartedTurn({})]);
    }),
  );

  it.effect("records each connect and each change", () =>
    Effect.gen(function* () {
      const scripted = yield* makeScriptedAdapter({ canChange: (_, field) => field === "model" });
      const connection = yield* scripted.adapter.connect(connectInput);
      yield* scripted.adapter.connect({ ...connectInput, nativeHandle: "session-1" });
      const changed = { ...launchInput, model: "sonnet" };
      yield* connection.change(changed);

      const first = yield* scripted.nextConnection;
      const handles = (yield* scripted.connections).map(({ input }) => input.nativeHandle);
      assert.deepStrictEqual(handles, [null, "session-1"]);
      assert.deepStrictEqual(yield* first.changes, [changed]);
    }),
  );

  it.effect("declares the capabilities that the test gives, and none without them", () =>
    Effect.gen(function* () {
      const declared = yield* makeScriptedAdapter({ capabilities: { steer: true, modes: ["plan"] } });
      const plain = yield* makeScriptedAdapter();

      assert.deepStrictEqual(declared.adapter.capabilities(null), { steer: true, modes: ["plan"] });
      assert.deepStrictEqual(plain.adapter.capabilities(null), {});
    }),
  );

  it.effect("starts the process that the test names, and ends when the output of the process ends", () =>
    Effect.gen(function* () {
      const output = yield* Queue.unbounded<Uint8Array, Cause.Done>();
      const process: HarnessProcess = {
        output: Stream.fromQueue(output),
        write: () => Effect.void,
        endInput: Effect.asVoid(Queue.end(output)),
        exit: Effect.succeed(Exited({ code: ExitCode(0) })),
      };
      const command = { command: "harness", arguments: [], folder: "/", environment: {} };
      const started = yield* Queue.unbounded<typeof command>();
      const scripted = yield* makeScriptedAdapter({ process: command });
      const connection = yield* scripted.adapter.connect({
        ...connectInput,
        startProcess: () => Effect.as(Queue.offer(started, command), process),
      });

      assert.deepStrictEqual(yield* Queue.take(started), command);
      yield* connection.close;
      const ending = yield* Stream.runCollect(connection.messages).pipe(
        Effect.timeoutOption("1 second"),
        Effect.forkScoped,
      );
      yield* TestClock.adjust("1 second");
      assert.deepStrictEqual(yield* Fiber.join(ending), Option.some([]));
    }),
  );

  it.effect(
    "[MA-405] fails a turn that repeats a message id of an earlier turn on a different connection",
    () =>
      Effect.gen(function* () {
        const scripted = yield* makeScriptedAdapter();
        const runOnce = Effect.fn("test.runOnce")(function* (runId: string) {
          const connection = yield* scripted.adapter.connect(connectInput);
          yield* readMessages(connection);
          yield* (yield* scripted.nextConnection).answerTurn(messageChunks("m1"));
          return yield* Stream.runCollect(connection.runTurn(turnOf(runId)));
        });
        yield* runOnce("run-1");
        const second = yield* Effect.exit(runOnce("run-2"));

        assert.isTrue(Exit.hasDies(second));
        assert.include(String(second), "TEXT_MESSAGE_START repeats the message id m1");
      }),
  );
});

const runStarted = (runId: string): StreamChunk => ({
  type: EventType.RUN_STARTED,
  runId,
  threadId: "thread",
  timestamp: 0,
});

const runError = (code: string, message: string): StreamChunk => ({
  type: EventType.RUN_ERROR,
  code,
  message,
  timestamp: 4,
});

describe("chunkFaults", () => {
  it.each<{
    readonly name: string;
    readonly chunks: ReadonlyArray<StreamChunk>;
    readonly faults: ReadonlyArray<string>;
  }>([
    {
      name: "[MA-405] two turns with their own ids",
      chunks: [
        runStarted("run-1"),
        ...messageChunks("m1"),
        ...messageChunks("m2"),
        runStarted("run-2"),
        ...messageChunks("m3"),
      ],
      faults: [],
    },
    {
      name: "[MA-405] an id that repeats in a later turn",
      chunks: [runStarted("run-1"), ...messageChunks("m1"), runStarted("run-2"), ...messageChunks("m1")],
      faults: messageTypes.map((type) => `${type} repeats the message id m1`),
    },
    {
      name: "[MA-405] a second message with the same id in one turn",
      chunks: [runStarted("run-1"), ...messageChunks("m1"), ...messageChunks("m1")],
      faults: ["TEXT_MESSAGE_START repeats the message id m1"],
    },
    {
      name: "[MA-439] a chunk with no timestamp",
      chunks: [{ type: EventType.TEXT_MESSAGE_END, messageId: "m1" }],
      faults: ["TEXT_MESSAGE_END has no timestamp"],
    },
    {
      name: "[MA-413] a code of the list",
      chunks: [runError("usage-limit", "The account reached its limit.")],
      faults: [],
    },
    {
      name: "[MA-413] an unknown code and an internal text",
      chunks: [runError("error_during_execution", "[ede_diagnostic] state")],
      faults: ["RUN_ERROR has the unknown code error_during_execution", "RUN_ERROR shows an internal text"],
    },
  ])("$name", ({ chunks, faults }) => {
    assert.deepStrictEqual(chunkFaults(chunks), faults);
  });
});
