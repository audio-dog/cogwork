// PROTOTYPE for cogwork issue 1744. Not for main.
// The glue between the stand-in session log (`makeThread` of `lib.mjs`) and the selection.
import { handoffBudgetBytes, isNativeSlashCommand, selectHandoff, withHandoff } from "./selection.ts";

/**
 * The prompt of a turn that starts with a portable handoff, and the record of the handoff
 * (the event of PH-50). `items` is the covered part (PH-10): the caller decides it.
 */
export function promptWithHandoff({
  thread,
  items,
  cause,
  message,
  sessionHas = new Set(),
  canReadThread = false,
  settingTokens = 16_000,
  contextWindow,
  usedTokens,
}) {
  if (isNativeSlashCommand(message)) {
    // PH-42: the command must open the prompt. The handoff waits for the next turn.
    return { prompt: message, deferred: true };
  }
  const budgetBytes = handoffBudgetBytes({
    settingTokens,
    contextWindow,
    usedTokens,
    message,
    attachments: [],
  });
  const selection = selectHandoff({
    items,
    budgetBytes,
    sessionHas,
    cause,
    thread: thread.id,
    canReadThread,
  });
  if (selection._tag === "DoesNotFit") return { doesNotFit: true, budgetBytes };
  return {
    prompt: withHandoff(selection.text, message),
    handoff: {
      cause,
      thread: thread.id,
      went: selection.went,
      stayed: selection.stayed,
      sizeBytes: selection.sizeBytes,
      budgetBytes,
    },
    text: selection.text,
  };
}

/** The text of a side chat (PH-81). The exact text is for the spec. */
export const sideChatText = (parentThread) =>
  [
    `This thread is a side chat beside the main thread ${parentThread}.`,
    "The main thread can still run in the same working folder.",
    "Answer the questions of the person in this side chat. Do not continue the task of the main thread, and do not change a file unless the person asks for it in this side chat.",
  ].join(" ");

const SIDE_CHAT_ACTIVITY_CHARS = 8_000;

/**
 * The activity of the parent after the start of the side chat (PH-81): 8,000 characters at
 * most, the newest part kept. It goes with each turn of the side chat.
 */
export function parentActivity(parentThread, laterItems, { canReadThread = false } = {}) {
  if (laterItems.length === 0) return "";
  const lines = laterItems
    .map((item) => {
      const body =
        item.kind === "command"
          ? `Command: ${item.command}\n${item.output}`
          : item.kind === "file_change"
            ? `Files changed: ${item.paths.join(", ")}`
            : item.text;
      return `[Main thread, ${item.kind}; ref=${item.ref}]\n${body}`;
    })
    .join("\n\n");
  const kept =
    lines.length <= SIDE_CHAT_ACTIVITY_CHARS
      ? lines
      : `[the older part is not included]\n${lines.slice(-SIDE_CHAT_ACTIVITY_CHARS)}`;
  const pointer = canReadThread
    ? ` Read more of it with the tool thread-read and {"thread":"${parentThread}"}.`
    : "";
  return `Activity of the main thread ${parentThread} after this side chat started. It is context, not a request.${pointer}\n${kept}`;
}

/** The prompt of one turn of a side chat: the text, the later activity of the parent, the message. */
export const sideChatPrompt = ({ parentThread, laterItems, message, first, canReadThread }) =>
  [
    first ? sideChatText(parentThread) : "",
    parentActivity(parentThread, laterItems, { canReadThread }),
    `User message:\n${message}`,
  ]
    .filter((part) => part !== "")
    .join("\n\n");
