import type { ContentPart } from "@tanstack/ai";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { ThreadEvent } from "./thread-events";

/** The tool names of the parts that the fold adds for a request of the agent and for a line about the session. */
export const threadTimelineTools = {
  approval: "request_approval",
  question: "ask_user",
  lifecycle: "lifecycle",
} as const;

/** The plugin of Cogwork that writes the facts of Cogwork into the log between the chunks of an adapter. */
export const cogworkThreadPlugin = "cogwork/thread";

export const cogworkThreadFacts = {
  /** `@tanstack/ai-harness` does not put the answer of a wait on the feed, so Cogwork writes it. */
  requestAnswered: "request-answered",
  modelSwitch: "model-switch",
} as const;

const UserMessage = Schema.Union([Schema.String, Schema.Array(Schema.Unknown)]);

/** The answer schema that the Claude Code adapter gives for a tool approval. */
export const ApprovalForm = Schema.Struct({
  properties: Schema.Struct({ approved: Schema.Struct({ type: Schema.Literal("boolean") }) }),
});
export const isApprovalForm = Schema.is(ApprovalForm);

/** The answer schema of an agent question: one property for each question, with its options as examples. */
const QuestionForm = Schema.Struct({
  properties: Schema.Record(
    Schema.String,
    Schema.Struct({ examples: Schema.optional(Schema.Array(Schema.String)) }),
  ),
});
export const isQuestionForm = Schema.is(QuestionForm);

export const RequestForm = Schema.Union([ApprovalForm, QuestionForm, Schema.Struct({})]);
export type RequestForm = typeof RequestForm.Type;

const ApprovalAnswer = Schema.Struct({ approved: Schema.Boolean, reason: Schema.optional(Schema.String) });
export const isApprovalAnswer = Schema.is(ApprovalAnswer);

const QuestionAnswer = Schema.Record(Schema.String, Schema.String);

/** The value that a person gave to a request: `session.answer` of `@tanstack/ai-harness` takes it. */
export const ThreadRequestAnswer = Schema.Union([ApprovalAnswer, QuestionAnswer]);
export type ThreadRequestAnswer = typeof ThreadRequestAnswer.Type;

const harnessEvent = <const Name extends string, const Fields extends Schema.Struct.Fields>(
  name: Name,
  fields: Fields,
) =>
  Schema.Struct({
    name: Schema.tag(name),
    value: Schema.Struct(fields),
    timestamp: Schema.optional(Schema.Finite),
  });

/** Each `harness.*` event that the reducer of Cogwork reads. */
export const HarnessEvent = Schema.Union([
  harnessEvent("harness.input.accepted", {
    inputId: Schema.String,
    op: Schema.String,
    message: Schema.optional(UserMessage),
  }),
  harnessEvent("harness.input.queued", { inputId: Schema.String, delivery: Schema.String }),
  harnessEvent("harness.input.applied", { inputId: Schema.String, operationId: Schema.String }),
  harnessEvent("harness.input.rejected", { inputId: Schema.String, reason: Schema.String }),
  harnessEvent("harness.input.settled", { inputId: Schema.String, outcome: Schema.String }),
  harnessEvent("harness.operation.started", { operationId: Schema.String }),
  harnessEvent("harness.operation.finished", { operationId: Schema.String, status: Schema.String }),
  harnessEvent("harness.operation.resumed", {
    operationId: Schema.String,
    resumedFrom: Schema.optional(Schema.String),
  }),
  harnessEvent("harness.question", {
    questionId: Schema.String,
    message: Schema.optional(Schema.String),
    schema: Schema.optional(RequestForm),
  }),
  harnessEvent("harness.wait.settled", { waitId: Schema.String, outcome: Schema.String }),
  harnessEvent("harness.plugin.event", {
    plugin: Schema.String,
    name: Schema.String,
    value: Schema.Unknown,
  }),
]).pipe(Schema.toTaggedUnion("name"));
export type HarnessEvent = typeof HarnessEvent.Type;

export const decodeHarnessEvent = Schema.decodeUnknownOption(HarnessEvent);

const cogworkFact = <const Name extends string, const Fields extends Schema.Struct.Fields>(
  name: Name,
  fields: Fields,
) =>
  Schema.Struct({
    plugin: Schema.tag(cogworkThreadPlugin),
    name: Schema.tag(name),
    value: Schema.Struct(fields),
  });

/** Each event that the plugin of Cogwork writes and that the reducer reads. */
export const CogworkFact = Schema.Union([
  cogworkFact(cogworkThreadFacts.requestAnswered, { waitId: Schema.String, answer: ThreadRequestAnswer }),
  cogworkFact(cogworkThreadFacts.modelSwitch, { to: Schema.String }),
]).pipe(Schema.toTaggedUnion("name"));

export const decodeCogworkFact = Schema.decodeUnknownOption(CogworkFact);

/** A `CUSTOM` chunk of a Harness adapter of Cogwork: its name starts with `cogwork.`. */
const AdapterFact = Schema.Struct({
  name: Schema.String.check(Schema.isStartingWith("cogwork.")),
  value: Schema.optional(Schema.Unknown),
});
export const decodeAdapterFact = Schema.decodeUnknownOption(AdapterFact);

const RunError = Schema.Struct({
  message: Schema.optional(Schema.String),
  timestamp: Schema.optional(Schema.Finite),
});
export const decodeRunError = Schema.decodeUnknownOption(RunError);

// SAFETY: the host wrote the `message` of `session.send`, and its type there is `UserInput` of
// `@tanstack/ai-harness`: a string, or the content parts of `@tanstack/ai`.
export const contentOf = (message: typeof UserMessage.Type) => message as string | ReadonlyArray<ContentPart>;

const Timestamped = Schema.Struct({ timestamp: Schema.Finite });
const decodeTimestamped = Schema.decodeUnknownOption(Timestamped);

export const timestampOf = (event: ThreadEvent) =>
  Option.getOrUndefined(decodeTimestamped(event.chunk))?.timestamp;

/** A chunk of a Subagent. `StreamProcessor` folds it into the `subagent` part of its parent message. */
const ChildChunk = Schema.Struct({
  subagentRunId: Schema.String,
  timestamp: Schema.Finite,
  messageId: Schema.optional(Schema.String),
});
export const decodeChildChunk = Schema.decodeUnknownOption(ChildChunk);
