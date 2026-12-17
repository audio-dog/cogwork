// PROTOTYPE — throwaway. The rows of the timeline of the chat home layout prototype (wayfinder
// ticket #1535), from the `useChat` messages. The rules are those of `MessagesTimeline.logic.ts` of
// t3code: a turn is a message of the person and the work until the next one; the work of a
// completed turn folds below one line; a steer cuts off the attempt before it.
// Delete this file with the other layout-prototype files.

import type { UIMessage } from "@tanstack/ai-client";

import type { MessageAnnotation, ThreadScript } from "./layout-prototype-chat-scripts";
import { type AnyToolCall, toolCallOf, workToolNames } from "./layout-prototype-chat-tools";
import { changesWorkflow } from "./workflow-editor-prototype-chat-tool";

export type WorkToolCall = Extract<
  AnyToolCall,
  { readonly name: "bash" | "read_file" | "search_files" | "edit_file" | "web_search" | "view_image" }
>;

/** A tool call that has a row of its own. */
export type SingleToolCall = Exclude<AnyToolCall, WorkToolCall | { readonly name: "todo_write" }>;

export type TimelineRow =
  | {
      readonly kind: "person";
      readonly id: string;
      readonly message: UIMessage;
      readonly annotation: MessageAnnotation;
      /** B1: messages of the person that follow each other with no reply between them group. */
      readonly groupedWithPrevious: boolean;
      readonly groupedWithNext: boolean;
    }
  | {
      readonly kind: "assistant-text";
      readonly id: string;
      readonly messageId: string;
      readonly text: string;
      readonly streaming: boolean;
      /** The last reply of a completed turn. Its actions (copy, fork, reply) show below it. */
      readonly final: boolean;
      readonly interrupted: boolean;
      readonly createdAt?: Date;
    }
  | { readonly kind: "thinking"; readonly id: string; readonly text: string; readonly live: boolean }
  | {
      readonly kind: "work-group";
      readonly id: string;
      readonly calls: ReadonlyArray<WorkToolCall>;
      readonly live: boolean;
    }
  | { readonly kind: "tool"; readonly id: string; readonly call: SingleToolCall; readonly live: boolean }
  | {
      readonly kind: "turn-fold";
      readonly id: string;
      readonly label: string;
      readonly open: boolean;
      readonly createdAt?: Date;
    }
  | {
      readonly kind: "attempt";
      readonly id: string;
      readonly label: string;
      readonly rows: ReadonlyArray<TimelineRow>;
    }
  | { readonly kind: "working"; readonly id: string; readonly startedAt: number }
  | { readonly kind: "load-earlier"; readonly id: string; readonly hiddenTurns: number };

export interface TimelineInput {
  readonly messages: ReadonlyArray<UIMessage>;
  readonly script: ThreadScript;
  readonly running: boolean;
  readonly runStartedAt: number;
  readonly runDurations: Readonly<Record<string, number>>;
  readonly interrupted: Readonly<Record<string, "stopped" | "steered">>;
  readonly shownTurns: number;
  readonly foldsToggled: ReadonlyArray<string>;
}

interface Turn {
  readonly person: UIMessage | null;
  readonly replies: ReadonlyArray<UIMessage>;
}

const isWorkCall = (call: SingleToolCall | WorkToolCall): call is WorkToolCall =>
  workToolNames.includes(call.name);

/** The tools that stay in view when the work of a turn folds. */
const staysInView = (call: SingleToolCall, live: boolean) => {
  if (live) return true;
  if (call.name === "plan" || call.name === "html_render") return true;
  if (call.name === "compaction" || call.name === "lifecycle") return true;
  if (call.name === "workflows") return changesWorkflow(call.input);
  if (call.name === "ask_user" || call.name === "request_approval" || call.name === "request_secret") {
    return call.output === undefined;
  }
  return false;
};

function turnsOf(messages: ReadonlyArray<UIMessage>, script: ThreadScript) {
  const turns: Array<{ person: UIMessage | null; replies: Array<UIMessage> }> = [];
  for (const message of messages) {
    if (script.annotations[message.id]?.hidden === true) continue;
    if (message.role === "user") turns.push({ person: message, replies: [] });
    else if (message.role === "assistant") {
      const last = turns.at(-1);
      if (last) last.replies.push(message);
      else turns.push({ person: null, replies: [message] });
    }
  }
  return turns satisfies ReadonlyArray<Turn>;
}

/** Appends a work tool call to the work group before it, or starts a new group. */
function addWorkCall(rows: Array<TimelineRow>, rowId: string, call: WorkToolCall, live: boolean) {
  const previous = rows.at(-1);
  if (previous?.kind === "work-group") {
    rows[rows.length - 1] = { ...previous, calls: [...previous.calls, call], live: previous.live || live };
    return;
  }
  rows.push({ kind: "work-group", id: rowId, calls: [call], live });
}

type MessagePart = UIMessage["parts"][number];

function addPartRows(
  rows: Array<TimelineRow>,
  message: UIMessage,
  part: MessagePart,
  rowId: string,
  live: boolean,
) {
  if (part.type === "thinking") {
    rows.push({ kind: "thinking", id: rowId, text: part.content, live });
    return;
  }
  if (part.type === "text") {
    if (part.content.trim() === "") return;
    rows.push({
      kind: "assistant-text",
      id: rowId,
      messageId: message.id,
      text: part.content,
      streaming: live,
      final: false,
      interrupted: false,
      createdAt: message.createdAt,
    });
    return;
  }
  if (part.type !== "tool-call") return;
  const call = toolCallOf(part);
  if (!call || call.name === "todo_write") return;
  const callLive = live && (call.output === undefined || call.streaming);
  if (isWorkCall(call)) {
    addWorkCall(rows, rowId, call, callLive);
    return;
  }
  rows.push({ kind: "tool", id: rowId, call, live: callLive });
}

/** The rows of the replies of one turn, in the order of their parts. */
function replyRows(replies: ReadonlyArray<UIMessage>, liveMessageId: string | null) {
  const rows: Array<TimelineRow> = [];
  for (const message of replies) {
    const live = message.id === liveMessageId;
    message.parts.forEach((part, index) => {
      // A call that waits for its output is live until the stream of its message ends.
      const partLive = live && (index === message.parts.length - 1 || part.type === "tool-call");
      addPartRows(rows, message, part, `${message.id}-${index}`, partLive);
    });
  }
  return rows;
}

const formatDuration = (ms: number) => {
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`;
};

const workedMsOf = (turn: Turn, input: TimelineInput) => {
  const { script } = input;
  const annotated = turn.replies.map((reply) => script.annotations[reply.id]?.workedMs).find(Boolean);
  if (annotated !== undefined) return annotated;
  const measured = turn.replies.map((reply) => input.runDurations[reply.id]).find(Boolean);
  if (measured !== undefined) return measured;
  return null;
};

function foldLabel(turn: Turn, input: TimelineInput, stopped: boolean) {
  const worked = workedMsOf(turn, input);
  if (worked === null) return stopped ? "You stopped" : "Worked";
  return stopped ? `You stopped after ${formatDuration(worked)}` : `Worked for ${formatDuration(worked)}`;
}

const interruptionOf = (message: UIMessage, input: TimelineInput) =>
  input.interrupted[message.id] ?? input.script.annotations[message.id]?.interrupted;

/** Marks the last reply text of the turn, so that its actions show below it. */
function withFinalText(rows: ReadonlyArray<TimelineRow>, interrupted: boolean) {
  const finalIndex = rows.findLastIndex((row) => row.kind === "assistant-text");
  return rows.map((row, index) =>
    index === finalIndex && row.kind === "assistant-text" ? { ...row, final: true, interrupted } : row,
  );
}

/** AQ-01, AQ-04, SE-01: a turn that waits for an answer of the person has not ended, so it does not fold. */
const waitsForPerson = (row: TimelineRow) =>
  row.kind === "tool" &&
  (row.call.name === "ask_user" ||
    row.call.name === "request_approval" ||
    row.call.name === "request_secret") &&
  row.call.output === undefined;

function completedTurnRows(
  turn: Turn,
  rows: ReadonlyArray<TimelineRow>,
  input: TimelineInput,
  turnId: string,
) {
  if (rows.some(waitsForPerson)) return withFinalText(rows, false);
  const lastReply = turn.replies.at(-1);
  const interruption = lastReply ? interruptionOf(lastReply, input) : undefined;
  const stopped = interruption === "stopped";
  const marked = withFinalText(rows, interruption !== undefined);
  const finalIndex = marked.findLastIndex((row) => row.kind === "assistant-text");
  const folded = marked.filter(
    (row, index) => index !== finalIndex && !(row.kind === "tool" && staysInView(row.call, false)),
  );
  if (folded.length === 0) return marked;
  const foldId = `${turnId}-fold`;
  // A11: a turn that the person stopped opens its fold, so the person sees where it stopped.
  const openByDefault = stopped;
  const open = input.foldsToggled.includes(foldId) ? !openByDefault : openByDefault;
  const fold: TimelineRow = {
    kind: "turn-fold",
    id: foldId,
    label: foldLabel(turn, input, stopped),
    open,
    createdAt: lastReply?.createdAt,
  };
  const kept = marked.filter((row) => !folded.includes(row));
  return [fold, ...(open ? folded : []), ...kept];
}

/** A12: the replies before a steer, in one box: "Cut off by a steer". */
function attemptRows(turn: Turn, turnId: string): ReadonlyArray<TimelineRow> {
  const rows = withFinalText(replyRows(turn.replies, null), true);
  return [{ kind: "attempt", id: `${turnId}-attempt`, label: "Attempt 1", rows }];
}

function turnRows(turn: Turn, isLast: boolean, input: TimelineInput, liveMessageId: string | null) {
  const turnId = turn.person?.id ?? `turn-${turn.replies[0]?.id ?? "start"}`;
  const person: ReadonlyArray<TimelineRow> = turn.person
    ? [
        {
          kind: "person",
          id: turn.person.id,
          message: turn.person,
          annotation: input.script.annotations[turn.person.id] ?? {},
          groupedWithPrevious: false,
          groupedWithNext: false,
        },
      ]
    : [];
  const lastReply = turn.replies.at(-1);
  const steered = lastReply !== undefined && interruptionOf(lastReply, input) === "steered" && !isLast;
  if (steered) return [...person, ...attemptRows(turn, turnId)];
  const rowsOfReplies = replyRows(turn.replies, liveMessageId);
  if (isLast && input.running) return [...person, ...rowsOfReplies];
  return [...person, ...completedTurnRows(turn, rowsOfReplies, input, turnId)];
}

type PersonRow = Extract<TimelineRow, { kind: "person" }>;

/** A Trigger message stands alone: it has its own header. */
const groupsWithPeople = (row: TimelineRow | undefined): row is PersonRow =>
  row?.kind === "person" && row.annotation.automation === undefined;

function groupedRow(row: TimelineRow, index: number, rows: ReadonlyArray<TimelineRow>): TimelineRow {
  if (!groupsWithPeople(row)) return row;
  return {
    ...row,
    groupedWithPrevious: groupsWithPeople(rows[index - 1]),
    groupedWithNext: groupsWithPeople(rows[index + 1]),
  };
}

export function timelineRows(input: TimelineInput): ReadonlyArray<TimelineRow> {
  const turns = turnsOf(input.messages, input.script);
  const hiddenTurns = Math.max(0, turns.length - input.shownTurns);
  const lastMessage = input.messages.at(-1);
  const liveMessageId = input.running && lastMessage?.role === "assistant" ? lastMessage.id : null;
  const shown = turns.slice(hiddenTurns);
  const rows = shown.flatMap((turn, index) =>
    turnRows(turn, index === shown.length - 1, input, liveMessageId),
  );
  const loadEarlier: ReadonlyArray<TimelineRow> =
    hiddenTurns > 0 ? [{ kind: "load-earlier", id: "load-earlier", hiddenTurns }] : [];
  const working: ReadonlyArray<TimelineRow> = input.running
    ? [{ kind: "working", id: "working", startedAt: input.runStartedAt }]
    : [];
  return [...loadEarlier, ...rows.map(groupedRow), ...working];
}

/** TH-32: the turns that the minimap marks: each message of the person that shows. */
export const turnStarts = (rows: ReadonlyArray<TimelineRow>) =>
  rows.filter((row): row is Extract<TimelineRow, { kind: "person" }> => row.kind === "person");
