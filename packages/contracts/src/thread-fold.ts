// PROTOTYPE of wayfinder ticket #1728: the one fold of a thread (SS-52). It makes the timeline from
// thread events, for a thread that opens and for a thread that streams. `StreamProcessor` of
// `@tanstack/ai` folds the AG-UI chunks. The reducer of Cogwork in this file folds the `harness.*`
// events of `@tanstack/ai-harness` and the events of Cogwork.

import { EventType, type StreamChunk, StreamProcessor, type UIMessage } from "@tanstack/ai";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";

import type { ThreadCursor, ThreadEarlierTurns, ThreadEvent } from "./thread-events";
import {
  CogworkFact,
  contentOf,
  decodeAdapterFact,
  decodeChildChunk,
  decodeCogworkFact,
  decodeHarnessEvent,
  decodeRunError,
  HarnessEvent,
  isApprovalForm,
  threadTimelineTools,
  timestampOf,
  type ThreadRequestAnswer,
} from "./thread-fold-events";
import {
  approvalInput,
  completed,
  dateOf,
  questionInput,
  requestOutput,
  requestStateOf,
  type ThreadFailedInput,
  type ThreadFact,
  type ThreadInputDelivery,
  type ThreadLifecycleLine,
  type ThreadPendingInput,
  type ThreadRequest,
  type ThreadRequestKind,
  type ThreadTimeline,
  toolRow,
  type ToolPayload,
} from "./thread-timeline";

interface Reduced {
  readonly accepted: ReadonlyMap<string, ThreadPendingInput>;
  readonly failedInputs: ReadonlyArray<ThreadFailedInput>;
  readonly steerMessageIds: ReadonlyArray<string>;
  readonly requests: ReadonlyArray<ThreadRequest>;
  readonly answers: ReadonlyMap<string, ThreadRequestAnswer>;
  readonly facts: ReadonlyArray<ThreadFact>;
  readonly runningOperations: ReadonlyArray<string>;
  readonly cursor: ThreadCursor | null;
}

const start: Reduced = {
  accepted: new Map(),
  failedInputs: [],
  steerMessageIds: [],
  requests: [],
  answers: new Map(),
  facts: [],
  runningOperations: [],
  cursor: null,
};

const withEntry = <Key, Value>(map: ReadonlyMap<Key, Value>, key: Key, value: Value) =>
  new Map(map).set(key, value);

const withoutEntry = <Key, Value>(map: ReadonlyMap<Key, Value>, key: Key) =>
  new Map([...map].filter(([candidate]) => candidate !== key));

const userMessageId = (inputId: string) => `user-${inputId}`;

const deliveryOf = (op: string): ThreadInputDelivery => (op === "steer" ? "steer" : "prompt");

// SAFETY: the host wrote a `StreamChunk` of `@tanstack/ai` into the log, and the wire schema keeps
// each key of it. A chunk with a type that `StreamProcessor` does not know changes no message.
const chunkOf = (event: ThreadEvent) => event.chunk as StreamChunk;

/**
 * The fold of one thread. `carry` takes an event that is before the events of the fold (see
 * `ThreadFollowItem.Carried`). `apply` takes the next event of the log. `timeline` gives the result.
 * A message that no event changed keeps its object, so a view can compare by identity.
 */
export function makeThreadFold() {
  const cell = { processor: new StreamProcessor(), reduced: start };
  const owners = new Map<string, string>();
  const childTimes = new Map<string, number>();
  const withTimes = new WeakMap<UIMessage, UIMessage>();

  const reduce = (change: (reduced: Reduced) => Reduced) => {
    cell.reduced = change(cell.reduced);
  };

  const setMessages = (messages: ReadonlyArray<UIMessage>) => cell.processor.setMessages([...messages]);

  /**
   * `StreamProcessor` gives a new message the time of the fold. A thread that opens again must show
   * the time of the event, so the fold puts that time on each message that the event added.
   */
  function claimNewMessages(event: ThreadEvent) {
    const messages = cell.processor.getMessages();
    const known = messages.findLastIndex((message) => owners.has(message.id));
    const added = messages.slice(known + 1);
    if (added.length === 0) return;
    added.forEach((message) => owners.set(message.id, event.operationId));
    const at = timestampOf(event);
    if (at === undefined) return;
    const createdAt = dateOf(at);
    setMessages([...messages.slice(0, known + 1), ...added.map((message) => ({ ...message, createdAt }))]);
  }

  function rememberChildTime(event: ThreadEvent) {
    const child = Option.getOrUndefined(decodeChildChunk(event.chunk));
    if (child === undefined) return;
    [child.subagentRunId, ...Option.toArray(Option.fromUndefinedOr(child.messageId))]
      .filter((key) => !childTimes.has(key))
      .forEach((key) => childTimes.set(key, child.timestamp));
  }

  const childAt = (runId: string, child: UIMessage): UIMessage => {
    const at = childTimes.get(child.id) ?? childTimes.get(runId);
    const message = withChildTimes(child);
    return at === undefined ? message : { ...message, createdAt: dateOf(at) };
  };

  /**
   * `StreamProcessor` also gives each message of a Subagent the time of the fold, and it makes the
   * `subagent` part again from its own state at each chunk. So the fold puts the time of the event
   * on these messages when it gives the timeline. An unchanged message gives the same object.
   */
  function withChildTimes(message: UIMessage): UIMessage {
    if (!message.parts.some((part) => part.type === "subagent")) return message;
    const known = withTimes.get(message);
    if (known !== undefined) return known;
    const parts = message.parts.map((part) =>
      part.type === "subagent"
        ? {
            ...part,
            subagent: {
              ...part.subagent,
              messages: part.subagent.messages.map((child) => childAt(part.subagent.id, child)),
            },
          }
        : part,
    );
    const timed = { ...message, parts };
    withTimes.set(message, timed);
    return timed;
  }

  function process(event: ThreadEvent) {
    rememberChildTime(event);
    cell.processor.processChunk(chunkOf(event));
    claimNewMessages(event);
  }

  /**
   * A row of the fold of Cogwork is a complete message. A tool call that goes through
   * `StreamProcessor` as chunks leaves an open message there, and the next run of the adapter
   * writes its text into that message.
   */
  function addRow(operationId: string, row: UIMessage) {
    setMessages([...cell.processor.getMessages(), row]);
    owners.set(row.id, operationId);
  }

  function completeRow(id: string, output: ToolPayload) {
    setMessages(
      cell.processor
        .getMessages()
        .map((message) => (message.id === id ? completed(message, output) : message)),
    );
  }

  function addLifecycleLine(event: ThreadEvent, line: ThreadLifecycleLine, at: number | undefined) {
    const id = `lifecycle-${event.cursor}`;
    addRow(event.operationId, toolRow(id, threadTimelineTools.lifecycle, line, {}, at));
  }

  function addUserMessage(input: ThreadPendingInput, at: number | undefined) {
    const id = userMessageId(input.inputId);
    if (owners.has(id)) return;
    const content = Predicate.isString(input.message) ? input.message : [...input.message];
    const added = cell.processor.addUserMessage(content, id);
    owners.set(id, "input");
    if (at === undefined) return;
    const dated = { ...added, createdAt: dateOf(at) };
    setMessages(cell.processor.getMessages().map((message) => (message.id === id ? dated : message)));
  }

  /**
   * A host stopped during a turn, and a new operation runs the turn again from its start. The log
   * keeps what the first operation wrote. The timeline shows the turn one time, so the fold removes
   * the messages of the first operation. A new `StreamProcessor` drops what the old one held for them.
   */
  function dropOperation(operationId: string) {
    const kept = cell.processor.getMessages().filter((message) => owners.get(message.id) !== operationId);
    cell.processor = new StreamProcessor({ initialMessages: kept });
    reduce((reduced) => ({
      ...reduced,
      runningOperations: reduced.runningOperations.filter((running) => running !== operationId),
      requests: reduced.requests.map((request) =>
        request.operationId === operationId && request.state === "open"
          ? { ...request, state: "cancelled" as const }
          : request,
      ),
    }));
  }

  function openRequest(
    event: ThreadEvent,
    question: Extract<HarnessEvent, { readonly name: "harness.question" }>,
  ) {
    const { questionId, message = "", schema: form } = question.value;
    const kind: ThreadRequestKind = isApprovalForm(form) ? "approval" : "question";
    reduce((reduced) => ({
      ...reduced,
      requests: [
        ...reduced.requests,
        { waitId: questionId, kind, operationId: event.operationId, message, state: "open" },
      ],
    }));
    const input = isApprovalForm(form) ? approvalInput(message) : questionInput(message, form);
    addRow(
      event.operationId,
      toolRow(questionId, threadTimelineTools[kind], input, undefined, question.timestamp),
    );
  }

  function settleRequest(waitId: string, outcome: string) {
    const request = cell.reduced.requests.find((candidate) => candidate.waitId === waitId);
    if (request === undefined || request.state !== "open") return;
    completeRow(waitId, requestOutput(request, outcome, cell.reduced.answers.get(waitId)));
    reduce((reduced) => ({
      ...reduced,
      requests: reduced.requests.map((candidate) =>
        candidate === request ? { ...request, state: requestStateOf(outcome) } : candidate,
      ),
    }));
  }

  function applyCogworkFact(event: ThreadEvent, fact: typeof CogworkFact.Type, at: number | undefined) {
    CogworkFact.match(fact, {
      "request-answered": ({ value }) =>
        reduce((reduced) => ({
          ...reduced,
          answers: withEntry(reduced.answers, value.waitId, value.answer),
        })),
      "model-switch": ({ value }) =>
        addLifecycleLine(event, { kind: "model-switch", text: `The model changed to ${value.to}` }, at),
    });
  }

  function applyPluginEvent(
    event: ThreadEvent,
    { value: pluginEvent, timestamp }: Extract<HarnessEvent, { readonly name: "harness.plugin.event" }>,
  ) {
    reduce((reduced) => ({
      ...reduced,
      facts: [
        ...reduced.facts,
        {
          cursor: event.cursor,
          source: "plugin",
          name: `${pluginEvent.plugin}:${pluginEvent.name}`,
          value: pluginEvent.value,
        },
      ],
    }));
    const fact = decodeCogworkFact(pluginEvent);
    if (Option.isSome(fact)) applyCogworkFact(event, fact.value, timestamp);
  }

  const applyHarnessEvent = (event: ThreadEvent, harness: HarnessEvent) =>
    HarnessEvent.match(harness, {
      "harness.input.accepted": ({ value }) => {
        const { message } = value;
        if (message === undefined) return;
        reduce((reduced) => ({
          ...reduced,
          accepted: withEntry(reduced.accepted, value.inputId, {
            inputId: value.inputId,
            delivery: deliveryOf(value.op),
            message: contentOf(message),
            queued: false,
          }),
        }));
      },
      "harness.input.queued": ({ value }) => {
        const input = cell.reduced.accepted.get(value.inputId);
        if (input === undefined) return;
        const delivery = value.delivery === "steer" ? "steer" : input.delivery;
        reduce((reduced) => ({
          ...reduced,
          accepted: withEntry(reduced.accepted, value.inputId, { ...input, queued: true, delivery }),
        }));
      },
      "harness.input.applied": ({ value, timestamp }) => {
        const input = cell.reduced.accepted.get(value.inputId);
        if (input === undefined) return;
        addUserMessage(input, timestamp);
        const steered = input.delivery === "steer" ? [userMessageId(value.inputId)] : [];
        reduce((reduced) => ({
          ...reduced,
          accepted: withoutEntry(reduced.accepted, value.inputId),
          steerMessageIds: [...reduced.steerMessageIds, ...steered],
        }));
      },
      "harness.input.rejected": ({ value }) =>
        reduce((reduced) => ({
          ...reduced,
          accepted: withoutEntry(reduced.accepted, value.inputId),
          failedInputs: [...reduced.failedInputs, { inputId: value.inputId, reason: value.reason }],
        })),
      "harness.input.settled": ({ value }) => {
        if (!cell.reduced.accepted.has(value.inputId)) return;
        reduce((reduced) => ({
          ...reduced,
          accepted: withoutEntry(reduced.accepted, value.inputId),
          failedInputs: [...reduced.failedInputs, { inputId: value.inputId, reason: value.outcome }],
        }));
      },
      "harness.operation.started": ({ value }) =>
        reduce((reduced) => ({
          ...reduced,
          runningOperations: [...reduced.runningOperations, value.operationId],
        })),
      "harness.operation.finished": ({ value }) =>
        reduce((reduced) => ({
          ...reduced,
          runningOperations: reduced.runningOperations.filter((running) => running !== value.operationId),
        })),
      "harness.operation.resumed": ({ value }) => {
        if (value.resumedFrom !== undefined) dropOperation(value.resumedFrom);
      },
      "harness.question": (question) => openRequest(event, question),
      "harness.wait.settled": ({ value }) => settleRequest(value.waitId, value.outcome),
      "harness.plugin.event": (pluginEvent) => applyPluginEvent(event, pluginEvent),
    });

  function applyCustom(event: ThreadEvent) {
    const harness = decodeHarnessEvent(event.chunk);
    if (Option.isSome(harness)) {
      applyHarnessEvent(event, harness.value);
      return;
    }
    const fact = decodeAdapterFact(event.chunk);
    if (Option.isNone(fact)) return;
    const { name, value } = fact.value;
    reduce((reduced) => ({
      ...reduced,
      facts: [...reduced.facts, { cursor: event.cursor, source: "adapter", name, value }],
    }));
  }

  function applyRunError(event: ThreadEvent) {
    const error = Option.getOrUndefined(decodeRunError(event.chunk));
    const line = {
      kind: "interrupted",
      text: "The agent stopped",
      detail: error?.message,
      retry: true,
    } as const;
    addLifecycleLine(event, line, error?.timestamp);
  }

  function fold(event: ThreadEvent) {
    if (event.chunk.type === EventType.CUSTOM) {
      applyCustom(event);
      return;
    }
    if (event.chunk.type === EventType.RUN_ERROR) {
      applyRunError(event);
      return;
    }
    process(event);
  }

  return {
    carry: fold,
    apply: (event: ThreadEvent) => {
      fold(event);
      reduce((reduced) => ({ ...reduced, cursor: event.cursor }));
    },
    timeline: (): ThreadTimeline => ({
      messages: cell.processor
        .getMessages()
        .filter(({ parts }) => parts.length > 0)
        .map(withChildTimes),
      pendingInputs: [...cell.reduced.accepted.values()],
      failedInputs: cell.reduced.failedInputs,
      steerMessageIds: cell.reduced.steerMessageIds,
      requests: cell.reduced.requests,
      facts: cell.reduced.facts,
      runningOperations: cell.reduced.runningOperations,
      cursor: cell.reduced.cursor,
    }),
  };
}

export type ThreadFold = ReturnType<typeof makeThreadFold>;

/** The events that a client holds for one thread: the result of the three read calls. */
export interface ThreadEvents {
  readonly carried: ReadonlyArray<ThreadEvent>;
  readonly events: ReadonlyArray<ThreadEvent>;
  /** The `before` of a read of earlier turns. */
  readonly after: ThreadCursor | null;
  readonly hasEarlier: boolean;
}

export const noThreadEvents: ThreadEvents = { carried: [], events: [], after: null, hasEarlier: false };

/** TL-2: the events of a client after a read of earlier turns. The range goes before the events. */
export function withEarlierTurns(held: ThreadEvents, earlier: ThreadEarlierTurns): ThreadEvents {
  const inRange = new Set<string>(earlier.events.map((event) => event.cursor));
  return {
    carried: [...earlier.carried, ...held.carried.filter((event) => !inRange.has(event.cursor))],
    events: [...earlier.events, ...held.events],
    after: earlier.after,
    hasEarlier: earlier.hasEarlier,
  };
}

/** The timeline of the events that a client holds. A thread that streams gives the same result from `makeThreadFold`. */
export function foldThreadEvents(held: Pick<ThreadEvents, "carried" | "events">): ThreadTimeline {
  const fold = makeThreadFold();
  held.carried.forEach(fold.carry);
  held.events.forEach(fold.apply);
  return fold.timeline();
}
