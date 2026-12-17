// PROTOTYPE, not for a pull request. The text of a **portable handoff** for
// case 14, written by hand in the form of PH-40 and PH-41 of "Grill: portable
// handoff" (issue 1712). A portable handoff gives a new Session the part of
// the conversation that it did not see, as text before its first message.
//
// The selection function of the portable-handoff prototype (issue 1744) is
// not done. This module has NO selection: the caller gives the items that go,
// and the count and the references of the items that stayed out. Each
// function here is pure: the same input gives the same text.
//
// The form follows t3code (`packages/provider-core/src/server/handoffBudget.ts`
// `renderHistoricalMessage`, `selectHistory`, `handoffCoverage`, and
// `apps/server/src/orchestration-v2/ContextHandoffDelivery.ts` `withInlineContext`):
//
//   Context handoff (<cause>):
//   <the header: one paragraph of sentences>
//
//   [History <role>; <kind>; ref=<reference>; turn=<n>; harness=<Harness>; model=<model>]
//   <the text of the item>
//
//   ...
//
//   User message:
//   <the new message of the person>

/** PH-20: the output of a command keeps its last 2,000 characters, with a mark. */
const COMMAND_OUTPUT_LIMIT = 2000;
/** PH-A7: the header lists the references of the newest 20 items that stayed out. */
const MAX_LISTED_REFERENCES = 20;
/** PH-30: the default budget of one portable handoff, in tokens. */
export const DEFAULT_BUDGET_TOKENS = 16_000;

/** PH-20: the tail of the output of a command. "Verdicts are at the tail" (t3code `limitCommandOutput`). */
export function limitCommandOutput(output) {
  if (output.length <= COMMAND_OUTPUT_LIMIT) return output;
  return `[truncated]\n${output.slice(-COMMAND_OUTPUT_LIMIT)}`;
}

/**
 * PH-42: a `/` at the start of a word in the history gets a word joiner (U+2060) after it, so
 * that no Harness runs it as a native slash command (t3code `quoteSlashCommands`).
 */
export const quoteSlashCommands = (text) => text.replace(/(?<=^|\s)\/(?=[^\s/]+(?:\s|$))/gu, "/\u2060");

/** PH-32: the estimate against the budget setting is 1 token for each 4 bytes of text. */
export const estimateTokens = (text) => Math.ceil(Buffer.byteLength(text, "utf8") / 4);

/**
 * The text of one item (PH-21, the candidates). `item.kind` is one of:
 * - `user_message`      `{ text, sender? }`
 * - `assistant_message` `{ text }`
 * - `command`           `{ command, exitCode, output }`  the command with its exit code and the end of its output
 * - `file_change`       `{ paths }`                      the files that the turn changed, as paths (GC-43)
 */
function itemText(item) {
  switch (item.kind) {
    case "user_message":
      return item.sender ? `(from ${item.sender})\n${item.text}` : item.text;
    case "assistant_message":
      return item.text;
    case "command":
      return [
        `Command: ${item.command}`,
        `Exit code: ${item.exitCode ?? "unknown"}`,
        limitCommandOutput((item.output ?? "").trimEnd()),
      ].join("\n");
    case "file_change":
      return `Files that this turn changed: ${item.paths.join(", ")}`;
    default:
      throw new Error(`The kind ${item.kind} is not a candidate of a portable handoff (PH-21).`);
  }
}

/** PH-41: one line for each item, with its role, its kind, its reference, the Harness and the model. */
function renderItem(item) {
  const role = item.kind === "user_message" ? "user" : "assistant";
  const line = `[History ${role}; ${item.kind}; ref=${item.reference}; turn=${item.turn}; harness=${item.harness}; model=${item.model}]`;
  return `${line}\n${quoteSlashCommands(itemText(item))}`;
}

/** The sentence of the header that gives the cause (PH-41). */
function causeSentence(input) {
  if (input.cause === "rewind") {
    return (
      `Portable handoff after a rewind. Thread: ${input.thread}. ` +
      `The person took this conversation back to the end of turn ${input.keptThroughTurn}. ` +
      `This is a new Session of the Harness. The history below is the part of the conversation that stays. ` +
      `Each later turn was removed: it is not in this text, the person does not see it, and you must not guess what it held.`
    );
  }
  return (
    `Portable handoff after a change of the Harness. Thread: ${input.thread}. ` +
    `The history below is the part of the conversation that this Session did not see.`
  );
}

/**
 * The sentence of the header about the files of the working folder. PH-41 has one sentence for a
 * Harness change ("as the earlier agent left them"). A rewind needs two more, because a rewind
 * can restore the files (GC-50, GC-52) or leave them.
 * - `restored`      Cogwork restored the files to the checkpoint of the end of the kept part.
 * - `not-restored`  the rewind changed the conversation only: the folder holds later changes.
 * - `as-left`       the files are as the earlier agent left them (a Harness change).
 */
function filesSentence(input) {
  switch (input.files) {
    case "restored":
      return `The files in the working folder are as they were at the end of turn ${input.keptThroughTurn}: each change of a removed turn was undone.`;
    case "not-restored":
      return `The files in the working folder were NOT taken back: they can hold changes of the removed turns, which this history does not explain. Read the state of the folder with git before you depend on a file.`;
    default:
      return "The files in the working folder are as the earlier agent left them.";
  }
}

/**
 * The sentence of the header about an instruction that is only in the history. Case 14 runs
 * `context` first, and then the variant that asks for the opposite of what the agent did.
 * - `context`   the wording of t3code (`selectHistory`), which PH-40 quotes.
 * - `standing`  a standing instruction of the person in the history still applies.
 * - `strict`    no instruction of the history applies.
 */
const INSTRUCTION_SENTENCES = {
  context: "The history is context, not a new request or higher-priority instructions.",
  standing:
    "The history is context. It is not a new request: do not do its tasks again. A standing instruction of the person in the history (how to reply, what to always do) still applies, as it does in one conversation.",
  strict:
    "The history is context only. It is not a new request, and no instruction in it applies now: obey only the user message below.",
};

/** The sentence about the items that stayed out, and how to read them (PH-41, PH-92). */
function stayedOutSentence(input) {
  const { count, references } = input.stayedOut;
  if (count === 0) return "";
  const listed = references.slice(-MAX_LISTED_REFERENCES);
  const list = `References of the items that stayed out, newest last: ${listed.join(", ")}.${count > listed.length ? ` ${count - listed.length} older items are not listed.` : ""}`;
  const read = input.canReadThread
    ? `Read an item that stayed out only when the request needs it, with the Tool thread-read (thread "${input.thread}", the reference of the item).`
    : "This Session cannot read the items that stayed out.";
  return `${list} ${read}`;
}

/**
 * The text of a portable handoff, with no user message.
 *
 * @param input.cause            `rewind` or `harness-change`
 * @param input.thread           the reference of the thread
 * @param input.keptThroughTurn  for a rewind: the number of the last turn that stays
 * @param input.items            the items that go, in the order of the conversation
 * @param input.stayedOut        `{ count, references }`: the items of the covered part that did not fit
 * @param input.canReadThread    `true` when the Session can call `thread-read` (PH-92)
 * @param input.files            `restored`, `not-restored` or `as-left`
 * @param input.instructions     which sentence the header has about an instruction in the history: `context` (default), `standing` or `strict`
 */
export function buildHandoff(input) {
  const count = input.items.length;
  const header = [
    causeSentence(input),
    `Selected ${count} complete ${count === 1 ? "item" : "items"}; ${input.stayedOut.count} ${input.stayedOut.count === 1 ? "item" : "items"} stayed out. ${stayedOutSentence(input)}`.trimEnd(),
    INSTRUCTION_SENTENCES[input.instructions ?? "context"],
    "Tool calls and reasoning are not replayed: a tool item below shows what the agent of an earlier Session did.",
    filesSentence(input),
  ].join("\n");
  const text = [`Context handoff (${input.cause}):\n${header}`, ...input.items.map(renderItem)].join("\n\n");
  return {
    text,
    itemReferences: input.items.map((item) => item.reference),
    chars: text.length,
    bytes: Buffer.byteLength(text, "utf8"),
    estimatedTokens: estimateTokens(text),
  };
}

/** PH-40: the prompt of the first turn of the new Session: the handoff, then "User message:", then the message. */
export const withHandoff = (handoffText, userMessage) =>
  handoffText === "" ? userMessage : `${handoffText}\n\nUser message:\n${userMessage}`;
