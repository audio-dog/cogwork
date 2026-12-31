import { assert, describe, it } from "@effect/vitest";
import type { UIMessage } from "@tanstack/ai/client";

import { ThreadCursor, type ThreadEvent } from "./thread-event";
import { foldThreadEvents } from "./thread-fold";
import {
  at,
  continuedTurn,
  continuedTurnAtItsResume,
  failedTurnThenTurn,
  steeredTurn,
  stoppedTurn,
  turn,
  turnBeforeItsRun,
  turnCancelledByNoPerson,
  turnStoppedBeforeItsStart,
  turnsWithFacts,
  turnThatRuns,
  turnThatRunsAgain,
  turnThatRunsAgainBeforeOutput,
  turnThatSettlesLast,
  turnWithMarkedReply,
  turnWithNoOperationEnd,
  turnWithRetry,
  turnWithTwoTexts,
} from "./thread-fold-fixtures";

const fold = (events: ReadonlyArray<ThreadEvent>) => foldThreadEvents({ carried: [], events });

const foldOneTurn = (events: ReadonlyArray<ThreadEvent>) => {
  const { turns, messages } = fold(events);
  const [first] = turns;
  assert.isDefined(first);
  assert.lengthOf(turns, 1);
  return { turn: first, messages };
};

const partTypes = (messages: ReadonlyArray<UIMessage>) =>
  messages.map(({ parts }) => parts.map(({ type }) => type));

const textsOf = (messages: ReadonlyArray<UIMessage>) =>
  messages.map(({ parts }) => parts.flatMap((part) => (part.type === "text" ? [part.content] : [])).join(""));

describe("a turn that fails", () => {
  it("[MA-437] keeps its messages apart from the tool call of the next turn, and gives its failure", () => {
    const { messages, turns } = fold(failedTurnThenTurn);

    assert.deepStrictEqual(partTypes(messages), [
      ["text"],
      ["tool-call", "tool-result"],
      ["text"],
      ["tool-call", "tool-result"],
    ]);
    assert.deepStrictEqual(
      turns.map(({ status, failure, finalReply, messageIds }) => ({
        status,
        failure,
        finalReply,
        messageIds,
      })),
      [
        {
          status: "failed",
          failure: {
            message: "The model is overloaded",
            code: "overloaded",
            cursor: ThreadCursor.make("cursor-8"),
          },
          finalReply: null,
          messageIds: messages.slice(0, 2).map(({ id }) => id),
        },
        {
          status: "completed",
          failure: null,
          finalReply: null,
          messageIds: messages.slice(2).map(({ id }) => id),
        },
      ],
    );
  });

  it("[MA-437] has no failure when it then completes, and the new run has a message of its own", () => {
    const { turn: retried, messages } = foldOneTurn(turnWithRetry);

    assert.deepStrictEqual(partTypes(messages), [["text"], ["text"], ["tool-call", "tool-result"]]);
    assert.deepStrictEqual(
      { status: retried.status, failure: retried.failure },
      { status: "completed", failure: null },
    );
  });
});

describe("a turn that a daemon stop cut", () => {
  it("[MA-426] keeps the text of its first operation when the Harness took the input", () => {
    const { turn: continued, messages } = foldOneTurn(continuedTurn);

    assert.deepStrictEqual(textsOf(messages), ["List the files", "The first part.", "The second part."]);
    assert.deepStrictEqual(continued, {
      id: "operation-1",
      inputId: "input-1",
      status: "completed",
      startedAt: at(3),
      endedAt: at(17),
      stoppedByPerson: false,
      finalReply: { messageId: "reply-2", partIndex: 0 },
      failure: null,
      messageIds: ["input-1", "reply-1", "reply-2"],
    });
  });

  it("[MA-426] runs from the resume, with no end and no failure of its first operation", () => {
    const { turn: resumed } = foldOneTurn(continuedTurnAtItsResume);

    assert.deepStrictEqual(
      { status: resumed.status, endedAt: resumed.endedAt, failure: resumed.failure },
      { status: "running", endedAt: null, failure: null },
    );
  });

  it("[MA-426] shows only the output of the second operation when the Harness did not take the input", () => {
    const { turn: repeated, messages } = foldOneTurn(turnThatRunsAgain);
    const children = messages
      .flatMap(({ parts }) => parts)
      .flatMap((part) => (part.type === "subagent" ? part.subagent.messages : []));

    assert.deepStrictEqual(textsOf(messages), ["List the files", "I ask."]);
    assert.deepStrictEqual(partTypes(children), [["tool-call", "tool-result", "text"]]);
    assert.deepStrictEqual(
      [...messages, ...children].map(({ createdAt }) => createdAt),
      [at(1), at(20), at(28)],
    );
    assert.deepStrictEqual(
      { id: repeated.id, status: repeated.status, messageIds: repeated.messageIds },
      { id: "operation-1", status: "completed", messageIds: ["input-1", "reply-1"] },
    );
  });

  it("[MA-426] has only the new operation, and keeps the facts of the first one", () => {
    const { runningOperations, facts, messages } = fold(turnThatRunsAgainBeforeOutput);

    assert.deepStrictEqual(textsOf(messages), ["List the files"]);
    assert.deepStrictEqual(runningOperations, ["operation-2"]);
    assert.deepStrictEqual(
      facts.map(({ turnId, value }) => ({ turnId, value })),
      [{ turnId: "operation-1", value: "first" }],
    );
  });
});

describe("the time and the reply of a turn", () => {
  it("[MA-433] has a start, no end and no final reply while it runs, also between two calls of the model", () => {
    const { turn: running } = foldOneTurn(turnThatRuns);

    assert.deepStrictEqual(
      { status: running.status, startedAt: running.startedAt, endedAt: running.endedAt },
      { status: "running", startedAt: at(3), endedAt: null },
    );
    assert.isNull(running.finalReply);
    assert.isNull(foldOneTurn(turnBeforeItsRun).turn.startedAt);
  });

  it("[MA-433] has the times of its runs and the place of its reply when it completed", () => {
    const { turn: completed } = foldOneTurn(turn);

    assert.deepStrictEqual(
      { startedAt: completed.startedAt, endedAt: completed.endedAt, finalReply: completed.finalReply },
      { startedAt: at(3), endedAt: at(17), finalReply: { messageId: "reply-1", partIndex: 3 } },
    );
  });

  it.each([
    { name: "a person stopped", events: stoppedTurn, stoppedByPerson: true },
    { name: "is only cancelled", events: turnCancelledByNoPerson, stoppedByPerson: false },
  ])("[MA-433] says for a turn that $name if a person stopped it", ({ events, stoppedByPerson }) => {
    const { turn: cancelled } = foldOneTurn(events);

    assert.deepStrictEqual(
      {
        status: cancelled.status,
        endedAt: cancelled.endedAt,
        stoppedByPerson: cancelled.stoppedByPerson,
        finalReply: cancelled.finalReply,
      },
      {
        status: "cancelled",
        endedAt: at(events.length - 1),
        stoppedByPerson,
        finalReply: { messageId: "reply-1", partIndex: 0 },
      },
    );
  });

  it("[MA-433] is stopped by a person also when the event of the stop comes before its start", () => {
    assert.isTrue(foldOneTurn(turnStoppedBeforeItsStart).turn.stoppedByPerson);
  });

  it.each([
    { status: "aborted", when: "its operation has no end", events: turnWithNoOperationEnd, end: 9 },
    { status: "cancelled", when: "its operation ended before", events: turnThatSettlesLast, end: 4 },
  ])("is $status at the outcome of its input when $when", ({ status, events, end }) => {
    const { turn: ended } = foldOneTurn(events);

    assert.deepStrictEqual(
      { status: ended.status, endedAt: ended.endedAt, failure: ended.failure },
      { status, endedAt: at(end), failure: null },
    );
  });

  it.each([
    { name: "that the Harness marks", events: turnWithMarkedReply, messageId: "reply-1" },
    { name: "that comes last with no mark", events: turnWithTwoTexts, messageId: "reply-2" },
  ])("[MA-433] has as its final reply the text $name", ({ events, messageId }) => {
    assert.deepStrictEqual(foldOneTurn(events).turn.finalReply, { messageId, partIndex: 0 });
  });

  it("has a steer as a message of the same turn, and does not end with it", () => {
    const { turn: steered } = foldOneTurn(steeredTurn);

    assert.strictEqual(steered.status, "running");
    assert.deepStrictEqual(steered.messageIds, ["input-1", "reply-1", "input-2", "reply-2"]);
  });
});

describe("the facts of Cogwork", () => {
  it("have their place and their turn, and an event of a different plugin is no fact", () => {
    assert.deepStrictEqual(fold(turnsWithFacts).facts, [
      {
        cursor: ThreadCursor.make("cursor-4"),
        turnId: "operation-1",
        at: at(4),
        source: "adapter",
        name: "cogwork.note",
        value: "in a turn",
      },
      {
        cursor: ThreadCursor.make("cursor-5"),
        turnId: "operation-1",
        at: at(5),
        source: "plugin",
        name: "turn-stopped",
        value: { turnId: "operation-1" },
      },
      {
        cursor: ThreadCursor.make("cursor-11"),
        turnId: null,
        at: at(11),
        source: "plugin",
        name: "model-changed",
        value: { to: "opus" },
      },
    ]);
  });
});

describe("the running operations", () => {
  it("have an operation from its start to its end", () => {
    assert.deepStrictEqual(fold(turn.slice(0, -1)).runningOperations, ["operation-1"]);
    assert.deepStrictEqual(fold(turn).runningOperations, []);
  });
});
