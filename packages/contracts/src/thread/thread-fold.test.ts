import { assert, describe, it } from "@effect/vitest";
import type { ContentPart, UIMessage } from "@tanstack/ai/client";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { ThreadEvent } from "./thread-event";
import { foldThreadEvents, makeThreadFold } from "./thread-fold";
import {
  accepted,
  applied,
  at,
  feed,
  ofSubagent,
  reasoning,
  rejected,
  runFinished,
  runStarted,
  settled,
  subagentStarted,
  text,
  toolCall,
  turn,
  twoTurns,
  untimed,
} from "./thread-fold-fixtures";

const fold = (events: ReadonlyArray<ThreadEvent>) => foldThreadEvents({ carried: [], events });

const partsOf = (messages: ReadonlyArray<UIMessage>) => messages.flatMap(({ parts }) => parts);

const textsOf = (messages: ReadonlyArray<UIMessage>) =>
  partsOf(messages).flatMap((part) => (part.type === "text" ? [part.content] : []));

const subagentMessages = (messages: ReadonlyArray<UIMessage>) =>
  partsOf(messages).flatMap((part) => (part.type === "subagent" ? part.subagent.messages : []));

describe("a turn", () => {
  it("[SS-52, MA-441] gives the message of the person and the reply, each with the time of its event", () => {
    const { messages, pendingInputs, failedInputs, cursor } = fold(turn);

    assert.deepStrictEqual(
      messages.map(({ id, role, createdAt }) => ({ id, role, createdAt })),
      [
        { id: "input-1", role: "user", createdAt: at(1) },
        { id: "reply-1", role: "assistant", createdAt: at(6) },
      ],
    );
    assert.deepStrictEqual(partsOf(messages), [
      { type: "text", content: "List the files" },
      { type: "thinking", content: "I need a list" },
      {
        type: "tool-call",
        id: "call-1",
        name: "shell",
        arguments: '{"command":"ls"}',
        state: "complete",
        input: { command: "ls" },
        output: "README.md",
      },
      { type: "tool-result", toolCallId: "call-1", content: "README.md", state: "complete" },
      { type: "text", content: "There is one file." },
    ]);
    assert.deepStrictEqual({ pendingInputs, failedInputs }, { pendingInputs: [], failedInputs: [] });
    assert.strictEqual(cursor, turn.at(-1)?.cursor);
  });

  it("[SS-52, MA-441] gives the same messages when the accepted input is carried", () => {
    const [input, ...events] = turn;
    assert.isDefined(input);
    const timeline = makeThreadFold();

    timeline.carry(input);
    assert.isNull(timeline.timeline().cursor);
    events.forEach(timeline.apply);

    assert.deepStrictEqual(timeline.timeline(), fold(turn));
  });

  it("[SS-52, MA-441] gives the same timeline when it streams and when it opens, at each position", () => {
    const live = makeThreadFold();

    twoTurns.forEach((event, index) => {
      live.apply(event);
      assert.deepStrictEqual(live.timeline(), fold(twoTurns.slice(0, index + 1)));
    });
  });

  it("[SS-52, MA-441] keeps the object of a message that no later event changed", () => {
    const live = makeThreadFold();
    twoTurns.slice(0, turn.length).forEach(live.apply);
    const before = live.timeline().messages;
    twoTurns.slice(turn.length).forEach(live.apply);
    const after = live.timeline().messages;

    assert.lengthOf(before, 2);
    assert.lengthOf(after, 4);
    before.forEach((message, index) => assert.strictEqual(after[index], message));
    live.timeline().messages.forEach((message, index) => assert.strictEqual(after[index], message));
  });
});

describe("an input", () => {
  it("waits outside the messages until a turn takes it", () => {
    const { messages, pendingInputs } = fold(feed([accepted("input-1", "Hello")]));

    assert.deepStrictEqual(messages, []);
    assert.deepStrictEqual(pendingInputs, [
      { inputId: "input-1", op: "prompt", message: "Hello", acceptedAt: at(0) },
    ]);
  });

  it.each([
    { end: rejected("input-1"), reason: "busy" },
    { end: settled("input-1", "aborted"), reason: "aborted" },
  ])("that ends as $reason before a turn takes it is a failed input", ({ end, reason }) => {
    const { messages, pendingInputs, failedInputs } = fold(feed([accepted("input-1", "Hello"), end]));

    assert.deepStrictEqual({ messages, pendingInputs }, { messages: [], pendingInputs: [] });
    assert.deepStrictEqual(failedInputs, [{ inputId: "input-1", message: "Hello", reason }]);
  });

  it("stays pending when the log refuses the offer of a different host with its id", () => {
    const { pendingInputs, failedInputs } = fold(
      feed([accepted("input-1", "Hello"), rejected("input-1", { offered: true })]),
    );

    assert.deepStrictEqual(
      pendingInputs.map(({ inputId }) => inputId),
      ["input-1"],
    );
    assert.deepStrictEqual(failedInputs, []);
  });

  it("with no message is not pending, and adds no message", () => {
    const start = feed([accepted("input-1")]);

    assert.deepStrictEqual(fold(start).pendingInputs, []);
    assert.deepStrictEqual(fold(feed([accepted("input-1"), applied("input-1")])).messages, []);
  });

  it("keeps the content parts of its message", () => {
    const content: Array<ContentPart> = [
      { type: "text", content: "What is this?" },
      { type: "image", source: { type: "url", value: "https://example.com/a.png" } },
    ];
    const { messages } = fold(feed([accepted("input-1", content), applied("input-1")]));

    assert.deepEqual(partsOf(messages), content);
  });
});

describe("the chunks of a stream", () => {
  it("give a message a time when the event has none", () => {
    const { messages } = fold(
      untimed([accepted("input-1", "Hello"), applied("input-1"), ...text("reply-1", "Hi")]),
    );

    assert.deepStrictEqual(textsOf(messages), ["Hello", "Hi"]);
    messages.forEach(({ createdAt }) => assert.instanceOf(createdAt, Date));
  });

  it("give no message with no part, until a later chunk gives it one", () => {
    const [start, ...rest] = text("reply-1", "Hi");
    assert.isDefined(start);
    const events = feed([runStarted, { type: "REASONING_START", messageId: "reasoning-1" }, start, ...rest]);

    assert.deepStrictEqual(fold(events.slice(0, 3)).messages, []);
    assert.deepStrictEqual(
      fold(events).messages.map(({ id, createdAt }) => ({ id, createdAt })),
      [{ id: "reply-1", createdAt: at(2) }],
    );
  });

  it("give the text of a Subagent in the part of its parent, with its own time", () => {
    const live = makeThreadFold();
    const events = feed([
      runStarted,
      ...text("reply-1", "I ask"),
      subagentStarted("subagent-1"),
      ...ofSubagent("subagent-1", [...reasoning("thought-1", "Hm"), ...text("child-1", "Found it")]),
      ...ofSubagent("subagent-1", text("child-2", "Done")),
    ]);
    events.slice(0, -3).forEach(live.apply);
    const [first] = subagentMessages(live.timeline().messages);
    events.slice(-3).forEach(live.apply);
    const { messages } = live.timeline();
    const children = subagentMessages(messages);

    assert.deepStrictEqual(textsOf(messages), ["I ask"]);
    assert.deepStrictEqual(textsOf(children), ["Found it", "Done"]);
    assert.deepStrictEqual(
      children.map(({ id, createdAt }) => ({ id, createdAt })),
      [
        { id: "child-1", createdAt: at(10) },
        { id: "child-2", createdAt: at(13) },
      ],
    );
    assert.strictEqual(children[0], first);
  });

  it("give a message of a Subagent that no chunk names the time of the first chunk of the Subagent", () => {
    const events = feed([
      runStarted,
      subagentStarted("subagent-1"),
      ...ofSubagent("subagent-1", toolCall("call-1", "ok")),
    ]);

    assert.deepStrictEqual(
      subagentMessages(fold(events).messages).map(({ createdAt }) => createdAt),
      [at(1)],
    );
  });

  it("change nothing when a CUSTOM chunk has an unknown name", () => {
    const events = feed([
      runStarted,
      ...text("reply-1", "Hi"),
      { type: "CUSTOM", name: "vendor.note", value: { inputId: "input-1" } },
    ]);
    const { cursor, ...timeline } = fold(events);
    const { cursor: _, ...before } = fold(events.slice(0, -1));

    assert.strictEqual(cursor, events.at(-1)?.cursor);
    assert.deepStrictEqual(timeline, before);
  });

  it("give the same messages when RUN_STARTED is not the first chunk", () => {
    const reply = [...reasoning("reasoning-1", "Hm"), ...text("reply-1", "Hi")];
    const contentAfter = (start: number) =>
      fold(feed([...reply.slice(0, start), runStarted, ...reply.slice(start), runFinished])).messages.map(
        ({ id, role, parts }) => ({ id, role, parts }),
      );

    assert.deepStrictEqual(textsOf(fold(feed([runStarted, ...reply])).messages), ["Hi"]);
    assert.deepStrictEqual(contentAfter(3), contentAfter(0));
  });

  it("go below the message of the person that started their turn, also before RUN_STARTED", () => {
    const firstTurn = [
      accepted("input-1", "One"),
      applied("input-1"),
      runStarted,
      ...toolCall("call-1", "ok"),
      runFinished,
    ];
    const secondTurn = [
      accepted("input-2", "Two"),
      applied("input-2"),
      ...reasoning("reasoning-2", "Hm"),
      runStarted,
      ...text("reply-2", "Done"),
      runFinished,
    ];

    assert.deepStrictEqual(
      fold(feed(firstTurn, secondTurn)).messages.map(({ parts }) => parts.map(({ type }) => type)),
      [["text"], ["tool-call", "tool-result"], ["text"], ["thinking", "text"]],
    );
  });

  it("give a message the id and the time of the tool call that names it first", () => {
    const [start, ...rest] = toolCall("call-1", "ok");
    assert.isDefined(start);
    const call = [{ ...start, parentMessageId: "reply-1" }, ...rest, ...text("reply-1", "Done")];
    const idsAndTimes = (messages: ReadonlyArray<UIMessage>) =>
      messages.map(({ id, createdAt }) => ({ id, createdAt }));

    assert.deepStrictEqual(idsAndTimes(fold(feed([runStarted, ...call])).messages), [
      { id: "reply-1", createdAt: at(1) },
    ]);
    assert.deepStrictEqual(
      idsAndTimes(
        subagentMessages(
          fold(feed([subagentStarted("subagent-1"), ...ofSubagent("subagent-1", call)])).messages,
        ),
      ),
      [{ id: "reply-1", createdAt: at(1) }],
    );
  });

  it("keep the time and the object of the messages of two Subagents that use the same id", () => {
    const events = feed([
      runStarted,
      subagentStarted("subagent-1"),
      ...ofSubagent("subagent-1", text("child", "One")),
      subagentStarted("subagent-2"),
      ...ofSubagent("subagent-2", text("child", "Two")),
      ...text("reply-1", "Done"),
    ]);
    const live = makeThreadFold();
    events.slice(0, -1).forEach(live.apply);
    const before = subagentMessages(live.timeline().messages);
    events.slice(-1).forEach(live.apply);
    const after = subagentMessages(live.timeline().messages);

    assert.deepStrictEqual(
      after.map(({ createdAt }) => createdAt),
      [at(2), at(6)],
    );
    after.forEach((message, index) => assert.strictEqual(message, before[index]));
  });

  it("keep the message ids of a snapshot", () => {
    const snapshot = {
      type: "MESSAGES_SNAPSHOT",
      messages: [
        { id: "reply-1", role: "assistant", content: "One" },
        { id: "reply-2", role: "assistant", content: "Two" },
      ],
    };

    assert.deepStrictEqual(
      fold(feed([runStarted, snapshot])).messages.map(({ id }) => id),
      ["reply-1", "reply-2"],
    );
  });

  it("[MA-736] show a reply one time when the log also has its transcript", () => {
    const transcript = {
      type: "harness.transcript",
      messages: [{ id: "reply-1", role: "assistant", content: "Hi" }],
    };
    const events = feed([runStarted, ...text("reply-1", "Hi"), transcript, runFinished]);

    assert.deepStrictEqual(textsOf(fold(events).messages), ["Hi"]);
  });

  it.each(['{"a":1}', "42"])("[MA-703] keep the tool result %s as text", (content) => {
    const { messages } = fold(feed([runStarted, ...toolCall("call-1", content), runFinished]));

    assert.deepStrictEqual(
      partsOf(messages).flatMap((part) => (part.type === "tool-result" ? [part.content] : [])),
      [content],
    );
  });
});

describe("ThreadEvent", () => {
  it.effect("keeps each field of a chunk, and needs its type", () =>
    Effect.gen(function* () {
      const [event] = feed(text("reply-1", "Hi"));
      assert.isDefined(event);

      assert.deepStrictEqual(yield* Schema.decodeEffect(ThreadEvent)(event), event);
      assert.isFalse(Schema.is(ThreadEvent)({ ...event, chunk: { messageId: "reply-1" } }));
    }),
  );
});
