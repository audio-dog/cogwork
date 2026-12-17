// PROTOTYPE of wayfinder ticket #1728

import type {
  ThreadPendingInput,
  ThreadRequestAnswer,
  ThreadState,
  ThreadTimeline,
} from "@cogwork/contracts";
import { createChat } from "@shadcn/helpers/tanstack-ai";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";

import type { SteerState } from "./layout-prototype-chat-context";
import type { ThreadDetails, ThreadScript } from "./layout-prototype-chat-scripts";
import type { ApprovalDecision, ApprovalOutput, QuestionOutput } from "./layout-prototype-chat-tools";

type ThreadMessage = ThreadTimeline["messages"][number];
type MessagePart = ThreadMessage["parts"][number];
type ImagePart = Extract<MessagePart, { readonly type: "image" }>;

const mediaUrlPrefix = "harness-media:";

const isStoredImage = (part: MessagePart): part is ImagePart =>
  part.type === "image" && part.source.type === "url" && part.source.value.startsWith(mediaUrlPrefix);

const dataUrlOf = (part: ImagePart, base64: string) =>
  `data:${part.source.mimeType ?? "image/png"};base64,${base64}`;

type StoredImageReader = (mediaId: string) => Option.Option<string>;

function shownPart(part: MessagePart, base64Of: StoredImageReader): ReadonlyArray<MessagePart> {
  if (!isStoredImage(part)) return [part];
  return Option.match(base64Of(part.source.value.slice(mediaUrlPrefix.length)), {
    onNone: () => [],
    onSome: (base64) => [{ ...part, source: { ...part.source, value: dataUrlOf(part, base64) } }],
  });
}

const withStoredImages = new WeakMap<ThreadMessage, ThreadMessage>();

function shownMessage(message: ThreadMessage, base64Of: StoredImageReader) {
  if (!message.parts.some(isStoredImage)) return message;
  const kept = withStoredImages.get(message);
  if (kept !== undefined) return kept;
  const parts = message.parts.flatMap((part) => shownPart(part, base64Of));
  const shown = { ...message, parts };
  if (parts.length === message.parts.length) withStoredImages.set(message, shown);
  return shown;
}

export const withStoredImageUrls = (messages: ReadonlyArray<ThreadMessage>, base64Of: StoredImageReader) =>
  messages.map((message) => shownMessage(message, base64Of));

const userMessageId = (inputId: string) => `user-${inputId}`;

type PendingPart = Exclude<ThreadPendingInput["message"], string>[number];

const textOfPart = (part: PendingPart) => (part.type === "text" ? part.content : "");

const textOf = (message: ThreadPendingInput["message"]) =>
  Predicate.isString(message) ? message : message.map(textOfPart).join("");

const pendingMessage = (input: ThreadPendingInput): ThreadMessage => ({
  id: userMessageId(input.inputId),
  role: "user",
  parts: [{ type: "text", content: textOf(input.message) }],
});

const earlierTurnsPlaceholder: ThreadMessage = { id: "earlier-turns", role: "user", parts: [] };

function shownTurnsOf(shown: ReadonlyArray<ThreadMessage>, hasEarlier: boolean) {
  const turnsOfThePerson = shown.filter(({ role }) => role === "user").length;
  const turnBeforeTheFirstMessageOfThePerson = 1;
  return hasEarlier ? turnsOfThePerson - 1 : turnsOfThePerson + turnBeforeTheFirstMessageOfThePerson;
}

export function shownThread(
  messages: ReadonlyArray<ThreadMessage>,
  pendingInputs: ReadonlyArray<ThreadPendingInput>,
  hasEarlier: boolean,
) {
  const shown = [
    ...(hasEarlier ? [earlierTurnsPlaceholder] : []),
    ...messages,
    ...pendingInputs.map(pendingMessage),
  ];
  return { messages: shown, shownTurns: shownTurnsOf(shown, hasEarlier) };
}

export function steerStateOf(timeline: ThreadTimeline, messageId: string): SteerState {
  const waits = timeline.pendingInputs.some(
    (input) => input.delivery === "steer" && userMessageId(input.inputId) === messageId,
  );
  if (waits) return "waiting";
  return timeline.steerMessageIds.includes(messageId) ? "read" : "none";
}

export const isRunning = (state: ThreadState | null) => state !== null && state.status !== "idle";

export const isAnswerable = (state: ThreadState | null, waitId: string) =>
  state?.answerableRequests.includes(waitId) === true;

const approves: ReadonlyArray<ApprovalDecision> = ["approved", "approved-for-session"];

export const approvalAnswer = (
  decision: ApprovalDecision,
  feedback: string | undefined,
): ThreadRequestAnswer => ({ approved: approves.includes(decision), reason: feedback });

export const questionAnswer = (output: QuestionOutput): ThreadRequestAnswer =>
  Object.fromEntries(
    Object.entries(output.answers).map(([questionId, chosen]) => [questionId, chosen.join(", ")]),
  );

export const unanswerableApproval: ApprovalOutput = { decision: "cancelled" };
export const unanswerableQuestion: QuestionOutput = { answers: {}, dismissed: true };

export const noDetails: ThreadDetails = {
  changes: { files: 0, additions: 0, deletions: 0 },
  contextWindow: { usedTokens: 0, maxTokens: 200_000 },
  usageLimits: [],
};

export const noScript: ThreadScript = {
  chat: createChat({ messageIdPrefix: "thread-stream", toolCallIdPrefix: "thread-stream-call" }),
  openWith: 0,
  shownTurns: Number.MAX_SAFE_INTEGER,
  annotations: {},
  notices: [],
  details: noDetails,
};
