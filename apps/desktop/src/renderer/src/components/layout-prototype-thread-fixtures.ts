// PROTOTYPE of wayfinder ticket #1728

import { ThreadCursor, type ThreadEvent, ThreadFollowItem, ThreadId } from "@cogwork/contracts";

export const threadId = ThreadId.make("thread-1");
const firstTimestamp = 1_800_000_000_000;
export const cursorAt = (position: number) => ThreadCursor.make(`${position}`);

const custom = (name: string, value: Readonly<Record<string, string>>) => ({ type: "CUSTOM", name, value });

export const accepted = (inputId: string, message: string, op = "prompt") =>
  custom("harness.input.accepted", { inputId, op, message });

export const applied = (inputId: string) => custom("harness.input.applied", { inputId, operationId: "op-1" });

const textStart = (messageId: string) => ({ type: "TEXT_MESSAGE_START", messageId, role: "assistant" });
const textDelta = (messageId: string, delta: string) => ({ type: "TEXT_MESSAGE_CONTENT", messageId, delta });
const textEnd = (messageId: string) => ({ type: "TEXT_MESSAGE_END", messageId });

const chunks = [
  accepted("in-1", "first"),
  applied("in-1"),
  textStart("reply-1"),
  accepted("in-2", "second"),
  textDelta("reply-1", "reply to first"),
  textEnd("reply-1"),
  applied("in-2"),
  textStart("reply-2"),
  textDelta("reply-2", "reply to "),
  accepted("in-3", "steer now", "steer"),
  textDelta("reply-2", "second"),
  applied("in-3"),
  textEnd("reply-2"),
];

interface Chunk {
  readonly type: string;
}

export const eventsOf = (chunks: ReadonlyArray<Chunk>, after: number): ReadonlyArray<ThreadEvent> =>
  chunks.map((chunk, index) => ({
    cursor: cursorAt(after + index + 1),
    threadId,
    operationId: "op-1",
    chunk: { ...chunk, timestamp: firstTimestamp + after + index },
  }));

export const log = eventsOf(chunks, 0);

export const eventItems = (events: ReadonlyArray<ThreadEvent>): ReadonlyArray<ThreadFollowItem> =>
  events.map((event) => ThreadFollowItem.cases.Event.make({ event }));

export const start = (after: number, hasEarlier: boolean) =>
  ThreadFollowItem.cases.Start.make({ after: cursorAt(after), hasEarlier });

const stateOf = (status: "idle" | "running") =>
  ThreadFollowItem.cases.State.make({ state: { status, answerableRequests: [] } });

export const idle = stateOf("idle");
export const running = stateOf("running");
export const historyEnd = ThreadFollowItem.cases.HistoryEnd.make({});
