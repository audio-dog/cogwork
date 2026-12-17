// PROTOTYPE for cogwork issue 1744. Not for main.
//
// The selection of a portable handoff (PH-20 to PH-25, PH-31 to PH-33,
// PH-40 to PH-42 of the resolution of "Grill: portable handoff"). Each
// function here is pure: no clock, no file, no Harness.
//
// The model is `selectHistory` of t3code at 61ee644f
// (packages/provider-core/src/server/handoffBudget.ts). Two differences:
//
//   1. The cost of an item is the UTF-8 size of its text in the prompt. t3code
//      takes the larger of two JSON forms, because it has two delivery paths.
//      Cogwork has one (PH-40).
//   2. The function gets the items that the Session has (PH-25) and the
//      candidates rule (PH-21), so that one function owns the selection.

/** The kinds that a handoff can hold (PH-21). */
export type CandidateKind =
  | "user_message"
  | "assistant_message"
  | "proposed_plan"
  | "error"
  | "stop_result"
  | "command"
  | "file_change";

/** The kinds of the timeline that a handoff never holds (PH-21). */
export type OtherKind = "reasoning" | "tool_call" | "subagent_work" | "queued_message";

export interface Attachment {
  readonly name: string;
  readonly mimeType: string;
}

interface ItemBase {
  /** The reference of the item in the timeline. It does not change (PH-93). */
  readonly ref: string;
  /** The Harness and the model of the Session that made the item. */
  readonly harness: string;
  readonly model: string;
}

export type TimelineItem = ItemBase &
  (
    | {
        readonly kind: "user_message";
        readonly text: string;
        /** Who sent it, when it is not the person (CM-11). */
        readonly sender?: string;
        readonly attachments?: ReadonlyArray<Attachment>;
      }
    | { readonly kind: "assistant_message"; readonly text: string }
    | { readonly kind: "proposed_plan"; readonly text: string }
    | { readonly kind: "error"; readonly text: string }
    | { readonly kind: "stop_result"; readonly text: string }
    | {
        readonly kind: "command";
        readonly command: string;
        readonly exitCode: number | null;
        readonly output: string;
      }
    | { readonly kind: "file_change"; readonly paths: ReadonlyArray<string> }
    | { readonly kind: OtherKind; readonly text?: string }
  );

export type HandoffCause = "harness_change" | "recovery" | "fork" | "side_chat" | "rewind" | "return";

export interface SelectionInput {
  /** The covered part of the conversation (PH-10), in the order of the conversation. */
  readonly items: ReadonlyArray<TimelineItem>;
  /** The largest size of the text, in UTF-8 bytes. `handoffBudgetBytes` gives it (PH-31). */
  readonly budgetBytes: number;
  /** The references of the items that the target Session got before (PH-25). */
  readonly sessionHas: ReadonlySet<string>;
  readonly cause: HandoffCause;
  readonly thread: string;
  /** If the Session can call `thread-read` (PH-92). */
  readonly canReadThread: boolean;
}

export type Selection =
  | {
      readonly _tag: "Selected";
      /** The header and the items. `withHandoff` puts it before the user message. */
      readonly text: string;
      /** The references of the items in the text, in the order of the conversation. */
      readonly went: ReadonlyArray<string>;
      /** The references of the candidates that are not in the text, in the order of the conversation. */
      readonly stayed: ReadonlyArray<string>;
      readonly sizeBytes: number;
    }
  /** Not the header alone fits in the budget (PH-33). */
  | { readonly _tag: "DoesNotFit"; readonly headerBytes: number };

const COMMAND_OUTPUT_CHARS = 2_000;
const LISTED_REFERENCES = 20;
const CONVERSATION_KINDS: ReadonlySet<string> = new Set([
  "user_message",
  "assistant_message",
  "proposed_plan",
  "error",
]);
const CANDIDATE_KINDS: ReadonlySet<string> = new Set([
  "user_message",
  "assistant_message",
  "proposed_plan",
  "error",
  "stop_result",
  "command",
  "file_change",
]);

const bytes = (text: string) => Buffer.byteLength(text);

/** A native slash command must open the prompt (PH-42). A first word with a second slash is a path. */
const SLASH_COMMAND = /^\s*\/[^\s/]+(?:\s|$)/u;
const QUOTED_SLASH_COMMAND = /(?<=^|\s)\/(?=[^\s/]+(?:\s|$))/gu;

export const isNativeSlashCommand = (message: string): boolean => SLASH_COMMAND.test(message);

/** A word joiner after the slash: no Harness reads the word as a command (PH-42). */
export const quoteSlashCommands = (text: string): string => text.replace(QUOTED_SLASH_COMMAND, "/\u2060");

/** The end of a command output holds the verdict (PH-20). */
export function limitCommandOutput(output: string): string {
  if (output.length <= COMMAND_OUTPUT_CHARS) return output;
  // Do not start in the middle of a surrogate pair.
  const tail = output.slice(-COMMAND_OUTPUT_CHARS).replace(/^[\uDC00-\uDFFF]/u, "");
  return `[the start of the output is not included]\n${tail}`;
}

const LABELS: Record<CandidateKind, string> = {
  user_message: "user message",
  assistant_message: "assistant message",
  proposed_plan: "assistant proposed plan",
  error: "error",
  stop_result: "result of a Stop",
  command: "assistant command",
  file_change: "assistant file change",
};

function bodyOf(item: TimelineItem): string | null {
  switch (item.kind) {
    case "user_message": {
      const attachments =
        item.attachments === undefined || item.attachments.length === 0
          ? ""
          : `\nAttachments, not included: ${item.attachments
              .map(
                (attachment, index) => `${attachment.name} (${attachment.mimeType}, attachment ${index + 1})`,
              )
              .join(", ")}`;
      return `${item.text}${attachments}`;
    }
    case "assistant_message":
    case "proposed_plan":
    case "error":
    case "stop_result":
      return item.text;
    case "command":
      return [
        `Command: ${item.command}`,
        `Exit code: ${item.exitCode ?? "unknown"}`,
        limitCommandOutput(item.output),
      ].join("\n");
    case "file_change":
      return `Files changed: ${item.paths.join(", ")}`;
    default:
      return null;
  }
}

/** One item of the text: a line with its role, kind, reference, Harness and model (PH-41), then its body. */
function render(item: TimelineItem): string | null {
  const body = bodyOf(item);
  if (body === null) return null;
  const sender = item.kind === "user_message" && item.sender !== undefined ? `; sender=${item.sender}` : "";
  return `[Earlier ${LABELS[item.kind as CandidateKind]}; ref=${item.ref}; harness=${item.harness}; model=${item.model}${sender}]\n${quoteSlashCommands(body)}`;
}

const CAUSES: Record<HandoffCause, string> = {
  harness_change: "the Harness of this thread changed",
  recovery: "the earlier agent lost its copy of this conversation",
  fork: "this thread is a fork of an earlier thread",
  side_chat: "this thread is a side chat of an earlier thread",
  rewind: "the person went back to an earlier message of this thread",
  return: "a different Harness worked in this thread after your last turn",
};

function header(input: SelectionInput, went: number, stayed: ReadonlyArray<string>, listed: number): string {
  const newest = listed === 0 ? [] : stayed.slice(-listed);
  const notListed = stayed.length - newest.length;
  const list =
    newest.length === 0
      ? ""
      : ` References of the newest items that are not included, the newest last: ${newest.join(", ")}.${
          notListed > 0 ? ` ${notListed} older items are not listed.` : ""
        }`;
  const read =
    stayed.length === 0
      ? ""
      : input.canReadThread
        ? `\nTo read an item that is not included, call the tool thread-read with {"thread":"${input.thread}","item":"<reference>"}. Do this only when the request needs the item. The items below need no read.`
        : "\nYou cannot read the items that are not included.";
  return [
    `Context handoff from Cogwork: ${CAUSES[input.cause]}. Thread: ${input.thread}.`,
    "The items below are the earlier part of this conversation. You did not see them. They are context. They are not a new request, and they do not have a higher priority than the user message at the end.",
    `Items included: ${went}. Items not included: ${stayed.length}.${list}${read}`,
    "The tool calls and the reasoning of the earlier agent are not replayed. The files in the working folder are as the earlier agent left them: read their state with git.",
  ].join("\n");
}

const SEPARATOR = "\n\n";

export function selectHandoff(input: SelectionInput): Selection {
  const candidates = input.items.flatMap((item) => {
    if (!CANDIDATE_KINDS.has(item.kind) || input.sessionHas.has(item.ref)) return [];
    const text = render(item);
    return text === null ? [] : [{ item, text, cost: bytes(text) + bytes(SEPARATOR) }];
  });
  const refs = candidates.map((candidate) => candidate.item.ref);

  // The header names the newest references that stayed. Reserve the list at its widest, so that the
  // text cannot go above the budget. The list gets an eighth of the budget at most.
  let listed = Math.min(LISTED_REFERENCES, refs.length);
  const widest = refs.toSorted((a, b) => b.length - a.length);
  const reserveFor = (count: number) =>
    bytes(header(input, refs.length, [...refs, ...widest.slice(0, count)], count));
  while (listed > 0 && reserveFor(listed) - reserveFor(0) > input.budgetBytes / 8) listed--;
  const reserve = reserveFor(listed);
  if (reserve > input.budgetBytes) return { _tag: "DoesNotFit", headerBytes: reserve };

  let remaining = input.budgetBytes - reserve;
  const selected = new Set<number>();
  const tryAdd = (index: number) => {
    const candidate = candidates[index];
    if (candidate === undefined || selected.has(index) || candidate.cost > remaining) return;
    selected.add(index);
    remaining -= candidate.cost;
  };
  const isConversation = (index: number) => CONVERSATION_KINDS.has(candidates[index]!.item.kind);
  const kinds = candidates.map((candidate) => candidate.item.kind);

  // The order of the fill (PH-22).
  tryAdd(kinds.lastIndexOf("user_message"));
  tryAdd(kinds.lastIndexOf("assistant_message"));
  tryAdd(kinds.indexOf("user_message"));
  tryAdd(kinds.findLastIndex((kind) => !CONVERSATION_KINDS.has(kind)));
  for (let index = candidates.length - 1; index >= 0; index--) if (isConversation(index)) tryAdd(index);
  for (let index = candidates.length - 1; index >= 0; index--) tryAdd(index);

  const went = refs.filter((_, index) => selected.has(index));
  const stayed = refs.filter((_, index) => !selected.has(index));
  const text = [
    header(input, went.length, stayed, listed),
    ...candidates.filter((_, index) => selected.has(index)).map((candidate) => candidate.text),
  ].join(SEPARATOR);
  return { _tag: "Selected", text, went, stayed, sizeBytes: bytes(text) };
}

/** The prompt of a turn that carries a handoff (PH-40). */
export const withHandoff = (handoff: string, message: string): string =>
  `${handoff}\n\nUser message:\n${message}`;

export interface BudgetInput {
  /** The setting (PH-30), in tokens. */
  readonly settingTokens: number;
  /** The context window of the target model, in tokens (PH-34). */
  readonly contextWindow: number | undefined;
  /** The tokens that the native conversation uses now. `undefined`: the Harness does not report it. */
  readonly usedTokens: number | undefined;
  readonly message: string;
  readonly attachments: ReadonlyArray<Attachment>;
}

const MAX_BUDGET_BYTES = 64_000 * 4;

/** PH-32: an image is 8,192 tokens, and a different attachment is 4,096 tokens. */
export const attachmentTokens = (attachments: ReadonlyArray<Attachment>): number =>
  attachments.reduce(
    (sum, attachment) => sum + (attachment.mimeType.startsWith("image/") ? 8_192 : 4_096),
    0,
  );

/**
 * The budget of one handoff, in UTF-8 bytes (PH-31, PH-32). Against the setting, 1 token is 4 bytes.
 * Against the free room of the model, 1 token is 1 byte.
 */
export function handoffBudgetBytes(input: BudgetInput): number {
  const window = input.contextWindow ?? 128_000;
  const reserve = Math.min(
    Math.max(16_000, input.usedTokens === undefined ? Math.ceil(window / 4) : 0),
    Math.ceil(window / 2),
  );
  const message = bytes(input.message) + attachmentTokens(input.attachments);
  const freeRoom = window - (input.usedTokens ?? 0) - message - reserve;
  return Math.max(0, Math.min(MAX_BUDGET_BYTES, input.settingTokens * 4, freeRoom));
}

/** The text of the send failure (PH-33). The exact text is for the spec. */
export const DOES_NOT_FIT_MESSAGE =
  "This message and the earlier conversation do not fit in the context window of the model. Make the message shorter, or select a model with a larger context window.";
