import type { ContentPart, UIMessage } from "@tanstack/ai";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { ThreadCursor } from "./thread-events";
import {
  type ApprovalForm,
  isApprovalAnswer,
  isQuestionForm,
  type RequestForm,
  type ThreadRequestAnswer,
} from "./thread-fold-events";

export type ThreadInputDelivery = "prompt" | "steer";

/** SS-44: an input that the log has and that no turn took yet. */
export interface ThreadPendingInput {
  readonly inputId: string;
  readonly delivery: ThreadInputDelivery;
  readonly message: string | ReadonlyArray<ContentPart>;
  readonly queued: boolean;
}

export interface ThreadFailedInput {
  readonly inputId: string;
  readonly reason: string;
}

export type ThreadRequestKind = "approval" | "question";

export interface ThreadRequest {
  readonly waitId: string;
  readonly kind: ThreadRequestKind;
  readonly operationId: string;
  readonly message: string;
  readonly state: "open" | "answered" | "cancelled" | "expired";
}

/** A fact of Cogwork that an adapter or the plugin of Cogwork wrote into the log. */
export interface ThreadFact {
  readonly cursor: ThreadCursor;
  readonly source: "adapter" | "plugin";
  readonly name: string;
  readonly value: unknown;
}

/** The input of the `request_approval` part. */
export interface ThreadApprovalInput {
  readonly kind: "command";
  readonly detail: string;
  readonly supportsFeedback: boolean;
}

/** The input of the `ask_user` part. */
export interface ThreadQuestionInput {
  readonly questions: ReadonlyArray<{
    readonly id: string;
    readonly header: string;
    readonly question: string;
    readonly allowCustom: boolean;
    readonly options: ReadonlyArray<{ readonly label: string }>;
  }>;
}

/** The input of the `lifecycle` part: a line about the session, not about the work. */
export interface ThreadLifecycleLine {
  readonly kind: "interrupted" | "model-switch";
  readonly text: string;
  readonly detail?: string | undefined;
  readonly retry?: boolean;
}

export type ThreadApprovalOutput =
  | { readonly decision: "approved" | "cancelled" }
  | { readonly decision: "declined"; readonly feedback: string | undefined };

export interface ThreadQuestionOutput {
  readonly answers: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly dismissed?: boolean;
}

export type ToolPayload =
  | ThreadApprovalInput
  | ThreadQuestionInput
  | ThreadLifecycleLine
  | ThreadApprovalOutput
  | ThreadQuestionOutput
  | Record<string, never>;

export interface ThreadTimeline {
  readonly messages: ReadonlyArray<UIMessage>;
  readonly pendingInputs: ReadonlyArray<ThreadPendingInput>;
  readonly failedInputs: ReadonlyArray<ThreadFailedInput>;
  /** The user messages that went into a turn that ran. */
  readonly steerMessageIds: ReadonlyArray<string>;
  readonly requests: ReadonlyArray<ThreadRequest>;
  readonly facts: ReadonlyArray<ThreadFact>;
  readonly runningOperations: ReadonlyArray<string>;
  /** The cursor of the last event of the log that the fold has. A client continues after it. */
  readonly cursor: ThreadCursor | null;
}

export const dateOf = (at: number) => DateTime.toDateUtc(DateTime.makeUnsafe(at));

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

const jsonOf = (payload: ToolPayload) => Option.getOrElse(encodeJson(payload), () => "{}");

export const approvalInput = (message: string): ThreadApprovalInput => ({
  kind: "command",
  detail: message,
  supportsFeedback: true,
});

const questionOf = (question: string, options: ReadonlyArray<string>) => ({
  id: question,
  header: question,
  question,
  allowCustom: true,
  options: options.map((label) => ({ label })),
});

export function questionInput(
  message: string,
  form: Exclude<RequestForm, typeof ApprovalForm.Type> | undefined,
): ThreadQuestionInput {
  if (!isQuestionForm(form)) return { questions: [questionOf(message, [])] };
  return {
    questions: Object.entries(form.properties).map(([question, { examples = [] }]) =>
      questionOf(question, examples),
    ),
  };
}

function answeredOutput(
  request: ThreadRequest,
  answer: ThreadRequestAnswer | undefined,
): ThreadApprovalOutput | ThreadQuestionOutput {
  if (isApprovalAnswer(answer)) {
    return answer.approved ? { decision: "approved" } : { decision: "declined", feedback: answer.reason };
  }
  if (answer === undefined) return request.kind === "approval" ? { decision: "approved" } : { answers: {} };
  return {
    answers: Object.fromEntries(Object.entries(answer).map(([question, value]) => [question, [value]])),
  };
}

export function requestOutput(
  request: ThreadRequest,
  outcome: string,
  answer: ThreadRequestAnswer | undefined,
) {
  if (outcome === "answered") return answeredOutput(request, answer);
  return request.kind === "approval"
    ? ({ decision: "cancelled" } as const)
    : { answers: {}, dismissed: true };
}

type ToolCallPart = Extract<UIMessage["parts"][number], { readonly type: "tool-call" }>;

export function toolRow(
  id: string,
  name: string,
  input: ToolPayload,
  output: ToolPayload | undefined,
  at: number | undefined,
): UIMessage {
  const call: ToolCallPart = {
    type: "tool-call",
    id,
    name,
    arguments: jsonOf(input),
    input,
    state: "input-complete",
  };
  const part: ToolCallPart = output === undefined ? call : { ...call, state: "complete", output };
  const row: UIMessage = { id, role: "assistant", parts: [part] };
  return at === undefined ? row : { ...row, createdAt: dateOf(at) };
}

export const completed = (row: UIMessage, output: ToolPayload): UIMessage => ({
  ...row,
  parts: row.parts.map((part) => (part.type === "tool-call" ? { ...part, state: "complete", output } : part)),
});

export function requestStateOf(outcome: string): ThreadRequest["state"] {
  if (outcome === "answered") return "answered";
  return outcome === "expired" ? "expired" : "cancelled";
}
