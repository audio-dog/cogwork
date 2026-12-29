import {
  type ContentPart,
  EventType,
  type MessagePart,
  type StreamChunk,
  StreamProcessor,
  type UIMessage,
} from "@tanstack/ai/client";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import type { ThreadCursor, ThreadEvent } from "./thread-event";

type InputMessage = string | Array<ContentPart>;

export interface ThreadPendingInput {
  readonly inputId: string;
  readonly op: string;
  readonly message: InputMessage;
  readonly acceptedAt: Date | undefined;
}

export interface ThreadFailedInput {
  readonly inputId: string;
  readonly message: InputMessage;
  readonly reason: string;
}

export interface ThreadTimeline {
  readonly messages: ReadonlyArray<UIMessage>;
  readonly pendingInputs: ReadonlyArray<ThreadPendingInput>;
  readonly failedInputs: ReadonlyArray<ThreadFailedInput>;
  readonly cursor: ThreadCursor | null;
}

const harnessEvent = <const Name extends string, const Fields extends Schema.Struct.Fields>(
  name: Name,
  value: Fields,
) =>
  Schema.Struct({
    name: Schema.tag(name),
    value: Schema.Struct({ inputId: Schema.String, ...value }),
    timestamp: Schema.optional(Schema.Finite),
  });

const HarnessInputEvent = Schema.Union([
  harnessEvent("harness.input.accepted", {
    op: Schema.String,
    message: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.Unknown)])),
  }),
  harnessEvent("harness.input.applied", {}),
  harnessEvent("harness.input.rejected", {
    reason: Schema.String,
    offered: Schema.optional(Schema.Boolean),
  }),
  harnessEvent("harness.input.settled", { outcome: Schema.String }),
]).pipe(Schema.toTaggedUnion("name"));

const decodeHarnessInputEvent = Schema.decodeUnknownOption(HarnessInputEvent);

const ChunkOrigin = Schema.Struct({
  timestamp: Schema.optional(Schema.Finite),
  messageId: Schema.optional(Schema.String),
  parentMessageId: Schema.optional(Schema.String),
  messages: Schema.optional(Schema.Array(Schema.Struct({ id: Schema.optional(Schema.String) }))),
  subagentRunId: Schema.optional(Schema.String),
});
const decodeChunkOrigin = Schema.decodeUnknownOption(ChunkOrigin);

const dateOf = (timestamp: number | undefined) =>
  Option.fromUndefinedOr(timestamp).pipe(
    Option.flatMap(DateTime.make),
    Option.map(DateTime.toDateUtc),
    Option.getOrUndefined,
  );

interface MessageOrigin {
  readonly id: string;
  readonly createdAt: Date | undefined;
}

interface ShownMessage {
  readonly source: UIMessage;
  readonly view: UIMessage;
}

interface FoldPosition {
  cursor: ThreadCursor | null;
}

// `StreamProcessor` copies each message of its list at a tool result, but it keeps the parts of a message
// that did not change.
const isUnchanged = (before: UIMessage, after: UIMessage) => {
  const { parts, ...rest } = after;
  return (
    Struct.keys(rest).every((key) => before[key] === after[key]) &&
    before.parts.length === parts.length &&
    parts.every((part, index) => part === before.parts[index])
  );
};

const childKey = (runId: string, messageId: string | undefined) => `${runId}/${messageId}`;

export function makeThreadFold() {
  // The default parser reads all the arguments of a tool call again at each delta, and no message shows
  // the result: `input` comes from a separate parse at the end of the call.
  const processor = new StreamProcessor({ jsonParser: { parse: () => undefined } });
  const operations = new Set<string>();
  const origins = new Map<string, MessageOrigin>();
  const subagentTimes = new Map<string, Date | undefined>();
  const shown = new WeakMap<MessagePart, ShownMessage>();
  const pending = new Map<string, ThreadPendingInput>();
  const failed: Array<ThreadFailedInput> = [];
  const position: FoldPosition = { cursor: null };

  function takePending(inputId: string) {
    const input = pending.get(inputId);
    pending.delete(inputId);
    return input;
  }

  function fail(inputId: string, reason: string) {
    const input = takePending(inputId);
    if (input === undefined) return;
    failed.push({ inputId, message: input.message, reason });
  }

  function foldCustom(chunk: ThreadEvent["chunk"]) {
    const event = Option.getOrUndefined(decodeHarnessInputEvent(chunk));
    if (event === undefined) return;
    HarnessInputEvent.match(event, {
      "harness.input.accepted": ({ value: { inputId, op, message }, timestamp }) => {
        if (message === undefined) return;
        pending.set(inputId, {
          inputId,
          op,
          // SAFETY: the host types this field as `UserInput` of `@tanstack/ai-harness`.
          message: message as InputMessage,
          acceptedAt: dateOf(timestamp),
        });
      },
      "harness.input.applied": ({ value: { inputId }, timestamp }) => {
        const input = takePending(inputId);
        if (input === undefined) return;
        processor.addUserMessage(input.message, inputId);
        origins.set(inputId, { id: inputId, createdAt: dateOf(timestamp) });
      },
      "harness.input.rejected": ({ value: { inputId, reason, offered } }) => {
        if (offered) return;
        fail(inputId, reason);
      },
      "harness.input.settled": ({ value: { inputId, outcome } }) => fail(inputId, outcome),
    });
  }

  function keepFirstOrigin(id: string, origin: MessageOrigin) {
    if (origins.has(id)) return;
    origins.set(id, origin);
  }

  function startOperation(operationId: string) {
    if (operations.has(operationId)) return;
    operations.add(operationId);
    // Without this, output before `RUN_STARTED` goes into the last message of the operation before.
    processor.prepareAssistantMessage();
  }

  function foldChunk({ chunk, cursor, operationId }: ThreadEvent) {
    startOperation(operationId);
    const origin = Option.getOrElse(decodeChunkOrigin(chunk), (): typeof ChunkOrigin.Type => ({}));
    const at = dateOf(origin.timestamp);
    const { messageId, parentMessageId, subagentRunId, messages = [] } = origin;
    if (subagentRunId !== undefined) {
      [subagentRunId, childKey(subagentRunId, messageId), childKey(subagentRunId, parentMessageId)]
        .filter((key) => !subagentTimes.has(key))
        .forEach((key) => subagentTimes.set(key, at));
    }

    const namedIds = [messageId, parentMessageId, ...messages.map(({ id }) => id)];
    const before = processor.getMessages();
    // SAFETY: the host wrote a `StreamChunk` into the log. `StreamProcessor` ignores an unknown type.
    processor.processChunk(chunk as StreamChunk);
    processor.getMessages().forEach(({ id }, index) => {
      // `StreamProcessor` gives a random id to a message that no chunk names, and a later chunk can
      // rename that message in its place.
      const renamed = before[index];
      keepFirstOrigin(id, {
        id: namedIds.includes(id) ? id : cursor,
        createdAt: renamed ? origins.get(renamed.id)?.createdAt : at,
      });
    });
  }

  function subagentOrigin(runId: string, id: string, index: number) {
    const key = childKey(runId, id);
    return subagentTimes.has(key)
      ? { id, createdAt: subagentTimes.get(key) }
      : { id: `${runId}-${index}`, createdAt: subagentTimes.get(runId) };
  }

  function showPart(part: MessagePart): MessagePart {
    if (part.type !== "subagent") return part;
    const { id: runId, messages } = part.subagent;
    const shownMessages = messages.flatMap((message, index) =>
      show(message, subagentOrigin(runId, message.id, index)),
    );
    return { ...part, subagent: { ...part.subagent, messages: shownMessages } };
  }

  function show(source: UIMessage, origin: MessageOrigin | undefined): ReadonlyArray<UIMessage> {
    const [firstPart] = source.parts;
    if (firstPart === undefined) return [];
    const known = shown.get(firstPart);
    if (known && isUnchanged(known.source, source)) return [known.view];
    const view = {
      ...source,
      id: origin?.id ?? source.id,
      createdAt: origin?.createdAt ?? source.createdAt,
      parts: source.parts.map(showPart),
    };
    shown.set(firstPart, { source, view });
    return [view];
  }

  const carry = (event: ThreadEvent) =>
    event.chunk.type === EventType.CUSTOM ? foldCustom(event.chunk) : foldChunk(event);

  return {
    carry,
    apply: (event: ThreadEvent) => {
      carry(event);
      position.cursor = event.cursor;
    },
    timeline: () =>
      ({
        messages: processor.getMessages().flatMap((message) => show(message, origins.get(message.id))),
        pendingInputs: [...pending.values()],
        failedInputs: [...failed],
        cursor: position.cursor,
      }) satisfies ThreadTimeline,
  };
}

export function foldThreadEvents({
  carried,
  events,
}: {
  readonly carried: ReadonlyArray<ThreadEvent>;
  readonly events: ReadonlyArray<ThreadEvent>;
}) {
  const fold = makeThreadFold();
  carried.forEach(fold.carry);
  events.forEach(fold.apply);
  return fold.timeline();
}
