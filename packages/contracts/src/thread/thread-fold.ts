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

import { CogworkThreadEvent, cogworkPlugin } from "./cogwork-events";
import type { ThreadCursor, ThreadEvent } from "./thread-event";
import { InputOutcome, OperationEnd, type ThreadTurn, trackTurns } from "./thread-turns";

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

export interface ThreadFact {
  readonly cursor: ThreadCursor;
  readonly turnId: string | null;
  readonly at: Date | null;
  readonly source: "plugin" | "adapter";
  readonly name: string;
  readonly value: unknown;
}

export interface ThreadTimeline {
  readonly messages: ReadonlyArray<UIMessage>;
  readonly turns: ReadonlyArray<ThreadTurn>;
  readonly runningOperations: ReadonlyArray<string>;
  readonly facts: ReadonlyArray<ThreadFact>;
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
    value: Schema.Struct(value),
    timestamp: Schema.optional(Schema.Finite),
  });

const HarnessThreadEvent = Schema.Union([
  harnessEvent("harness.input.accepted", {
    inputId: Schema.String,
    op: Schema.String,
    message: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.Unknown)])),
  }),
  harnessEvent("harness.input.applied", { inputId: Schema.String, operationId: Schema.String }),
  harnessEvent("harness.input.rejected", {
    inputId: Schema.String,
    reason: Schema.String,
    offered: Schema.optional(Schema.Boolean),
  }),
  harnessEvent("harness.input.settled", { inputId: Schema.String, outcome: InputOutcome }),
  harnessEvent("harness.operation.started", { operationId: Schema.String }),
  harnessEvent("harness.operation.finished", { operationId: Schema.String, status: OperationEnd }),
  harnessEvent("harness.operation.resumed", {
    operationId: Schema.String,
    resumedFrom: Schema.optional(Schema.String),
  }),
  harnessEvent("harness.plugin.event", {
    plugin: Schema.String,
    name: Schema.String,
    value: Schema.optional(Schema.Unknown),
  }),
]).pipe(Schema.toTaggedUnion("name"));

const decodeHarnessThreadEvent = Schema.decodeUnknownOption(HarnessThreadEvent);

const AdapterFact = Schema.Struct({
  name: Schema.String.check(Schema.isStartingWith("cogwork.")),
  value: Schema.optional(Schema.Unknown),
  timestamp: Schema.optional(Schema.Finite),
});
const decodeAdapterFact = Schema.decodeUnknownOption(AdapterFact);
const decodeCogworkThreadEvent = Schema.decodeUnknownOption(CogworkThreadEvent);

const RunChunk = Schema.Union([
  Schema.Struct({ type: Schema.tag("RUN_STARTED") }),
  Schema.Struct({ type: Schema.tag("RUN_FINISHED") }),
  Schema.Struct({
    type: Schema.tag("RUN_ERROR"),
    message: Schema.String,
    code: Schema.optional(Schema.String),
  }),
]).pipe(Schema.toTaggedUnion("type"));
const decodeRunChunk = Schema.decodeUnknownOption(RunChunk);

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

interface EventOrigin {
  readonly createdAt: Date | undefined;
  readonly operationId: string;
}

interface MessageOrigin extends EventOrigin {
  readonly id: string;
}

interface ShownMessage {
  readonly source: UIMessage;
  readonly view: UIMessage;
}

interface FoldState {
  cursor: ThreadCursor | null;
  processor: StreamProcessor;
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

const makeProcessor = (initialMessages: Array<UIMessage>) =>
  new StreamProcessor({
    initialMessages,
    // The default parser reads all the arguments of a tool call again at each delta, and no message shows
    // the result: `input` comes from a separate parse at the end of the call.
    jsonParser: { parse: () => undefined },
  });

export function makeThreadFold() {
  const state: FoldState = { cursor: null, processor: makeProcessor([]) };
  const turns = trackTurns();
  const operations = new Set<string>();
  const origins = new Map<string, MessageOrigin>();
  const subagentOrigins = new Map<string, EventOrigin>();
  const shown = new WeakMap<MessagePart, ShownMessage>();
  const pending = new Map<string, ThreadPendingInput>();
  const failed: Array<ThreadFailedInput> = [];
  const runningOperations = new Set<string>();
  const facts: Array<ThreadFact> = [];
  const takenInputs = new Set<string>();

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

  function addFact(
    { cursor, operationId }: ThreadEvent,
    fact: Pick<ThreadFact, "source" | "name" | "value">,
    timestamp: number | undefined,
  ) {
    const turnId = turns.turnIdOfFact(operationId) ?? null;
    facts.push({ cursor, turnId, at: dateOf(timestamp) ?? null, ...fact });
    const event = Option.getOrUndefined(decodeCogworkThreadEvent(fact));
    if (event === undefined) return;
    CogworkThreadEvent.match(event, {
      "turn-stopped": ({ value }) => turns.stopByPerson(value.turnId),
      "cogwork.input.taken": ({ value }) => takenInputs.add(value.inputId),
      "cogwork.reply.final": ({ value }) => turns.markFinalReply(operationId, value.messageId),
    });
  }

  function removeOutput(operationId: string) {
    const isOutput = ({ id, role }: UIMessage) =>
      role !== "user" && origins.get(id)?.operationId === operationId;
    const messages = state.processor.getMessages();
    state.processor = makeProcessor(messages.filter((message) => !isOutput(message)));
    // A turn that runs again can use the same ids again.
    messages.filter(isOutput).forEach(({ id }) => origins.delete(id));
    subagentOrigins.forEach((origin, key) => {
      if (origin.operationId === operationId) subagentOrigins.delete(key);
    });
  }

  function foldCustom(threadEvent: ThreadEvent) {
    const adapterFact = Option.getOrUndefined(decodeAdapterFact(threadEvent.chunk));
    if (adapterFact !== undefined) {
      const { name, value, timestamp } = adapterFact;
      addFact(threadEvent, { source: "adapter", name, value }, timestamp);
      return;
    }
    const event = Option.getOrUndefined(decodeHarnessThreadEvent(threadEvent.chunk));
    if (event === undefined) return;
    HarnessThreadEvent.match(event, {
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
      "harness.input.applied": ({ value: { inputId, operationId }, timestamp }) => {
        turns.start(operationId, inputId);
        const input = takePending(inputId);
        if (input === undefined) return;
        state.processor.addUserMessage(input.message, inputId);
        origins.set(inputId, { id: inputId, createdAt: dateOf(timestamp), operationId });
      },
      "harness.input.rejected": ({ value: { inputId, reason, offered } }) => {
        if (offered) return;
        fail(inputId, reason);
      },
      "harness.input.settled": ({ value: { inputId, outcome }, timestamp }) => {
        fail(inputId, outcome);
        turns.settle(inputId, outcome, dateOf(timestamp));
      },
      "harness.operation.started": ({ value: { operationId } }) => runningOperations.add(operationId),
      "harness.operation.finished": ({ value: { operationId, status }, timestamp }) => {
        runningOperations.delete(operationId);
        turns.finish(operationId, status, dateOf(timestamp));
      },
      "harness.operation.resumed": ({ value: { operationId, resumedFrom } }) => {
        if (resumedFrom === undefined) return;
        runningOperations.delete(resumedFrom);
        const inputId = turns.resume(operationId, resumedFrom);
        const keepsOutput = inputId === undefined || takenInputs.has(inputId);
        if (keepsOutput) return;
        removeOutput(resumedFrom);
      },
      "harness.plugin.event": ({ value: { plugin, name, value }, timestamp }) => {
        if (plugin !== cogworkPlugin) return;
        addFact(threadEvent, { source: "plugin", name, value }, timestamp);
      },
    });
  }

  function startOperation(operationId: string) {
    if (operations.has(operationId)) return;
    operations.add(operationId);
    // Without this, output before `RUN_STARTED` goes into the last message of the operation before.
    state.processor.prepareAssistantMessage();
  }

  function foldRun({ chunk, cursor, operationId }: ThreadEvent, at: Date | undefined) {
    const run = Option.getOrUndefined(decodeRunChunk(chunk));
    if (run === undefined) return;
    RunChunk.match(run, {
      RUN_STARTED: () => turns.runStarted(operationId, at),
      RUN_FINISHED: () => turns.runFinished(operationId, at),
      RUN_ERROR: ({ message, code = null }) => turns.runFailed(operationId, { message, code, cursor }),
    });
  }

  function foldChunk(event: ThreadEvent) {
    const { chunk, cursor, operationId } = event;
    startOperation(operationId);
    const origin = Option.getOrElse(decodeChunkOrigin(chunk), (): typeof ChunkOrigin.Type => ({}));
    const at = dateOf(origin.timestamp);
    const { messageId, parentMessageId, subagentRunId, messages = [] } = origin;
    if (subagentRunId === undefined) {
      foldRun(event, at);
    } else {
      [subagentRunId, childKey(subagentRunId, messageId), childKey(subagentRunId, parentMessageId)]
        .filter((key) => !subagentOrigins.has(key))
        .forEach((key) => subagentOrigins.set(key, { createdAt: at, operationId }));
    }

    const namedIds = [messageId, parentMessageId, ...messages.map(({ id }) => id)];
    const before = state.processor.getMessages();
    // SAFETY: the host wrote a `StreamChunk` into the log. `StreamProcessor` ignores an unknown type.
    state.processor.processChunk(chunk as StreamChunk);
    state.processor.getMessages().forEach(({ id }, index) => {
      if (!origins.has(id)) {
        // `StreamProcessor` gives a random id to a message that no chunk names, and a later chunk can
        // rename that message in its place.
        const renamed = before[index];
        const first = renamed && origins.get(renamed.id);
        origins.set(id, {
          ...(first ?? { createdAt: at, operationId }),
          id: namedIds.includes(id) ? id : cursor,
        });
      }
    });
  }

  function subagentOrigin(runId: string, id: string, index: number) {
    const named = subagentOrigins.get(childKey(runId, id));
    return named
      ? { id, createdAt: named.createdAt }
      : { id: `${runId}-${index}`, createdAt: subagentOrigins.get(runId)?.createdAt };
  }

  function showPart(part: MessagePart): MessagePart {
    if (part.type !== "subagent") return part;
    const { id: runId, messages } = part.subagent;
    const shownMessages = messages.flatMap((message, index) =>
      show(message, subagentOrigin(runId, message.id, index)),
    );
    return { ...part, subagent: { ...part.subagent, messages: shownMessages } };
  }

  function show(
    source: UIMessage,
    origin: Pick<MessageOrigin, "id" | "createdAt"> | undefined,
  ): ReadonlyArray<UIMessage> {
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
    event.chunk.type === EventType.CUSTOM ? foldCustom(event) : foldChunk(event);

  function showWithTurn(message: UIMessage) {
    const origin = origins.get(message.id);
    const turnId = origin && turns.turnIdOf(origin.operationId);
    return show(message, origin).map((view) => ({ turnId, view }));
  }

  function timeline() {
    const rows = state.processor.getMessages().flatMap(showWithTurn);
    const rowsByTurn = Map.groupBy(rows, ({ turnId }) => turnId);
    return {
      messages: rows.map(({ view }) => view),
      turns: turns.timeline((turnId) => rowsByTurn.get(turnId)?.map(({ view }) => view) ?? []),
      runningOperations: [...runningOperations],
      facts: [...facts],
      pendingInputs: [...pending.values()],
      failedInputs: [...failed],
      cursor: state.cursor,
    } satisfies ThreadTimeline;
  }

  return {
    carry,
    apply: (event: ThreadEvent) => {
      carry(event);
      state.cursor = event.cursor;
    },
    timeline,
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
