import type { UIMessage } from "@tanstack/ai/client";
import * as Schema from "effect/Schema";

import type { ThreadCursor } from "./thread-event";

export const OperationEnd = Schema.Literals(["completed", "failed", "cancelled", "interrupted"]);
export const InputOutcome = Schema.Literals(["completed", "failed", "interrupted", "aborted"]);

export type ThreadTurnStatus = "running" | typeof OperationEnd.Type | typeof InputOutcome.Type;

export interface ThreadFinalReply {
  readonly messageId: string;
  readonly partIndex: number;
}

export interface ThreadTurnFailure {
  readonly message: string;
  readonly code: string | null;
  readonly cursor: ThreadCursor;
}

export interface ThreadTurn {
  readonly id: string;
  readonly inputId: string;
  readonly status: ThreadTurnStatus;
  readonly startedAt: Date | null;
  readonly endedAt: Date | null;
  readonly stoppedByPerson: boolean;
  readonly finalReply: ThreadFinalReply | null;
  readonly failure: ThreadTurnFailure | null;
  readonly messageIds: ReadonlyArray<string>;
}

interface TurnRecord {
  readonly id: string;
  readonly inputId: string;
  status: ThreadTurnStatus;
  startedAt?: Date | undefined;
  runFinishedAt?: Date | undefined;
  statusAt?: Date | undefined;
  finalReplyMessageId?: string;
  failure: ThreadTurnFailure | null;
}

// `@tanstack/ai-harness` puts this in place of an operation id on an event of no operation, and on each
// event of a plugin, also while a turn runs.
const sessionOperation = "session";

const isRunning = ({ status }: TurnRecord) => status === "running";

const lastTextOf = (messages: ReadonlyArray<UIMessage>) =>
  messages
    .filter(({ role }) => role === "assistant")
    .flatMap(({ id, parts }) =>
      parts.flatMap((part, partIndex) =>
        part.type === "text" && part.content.trim() !== "" ? [{ messageId: id, partIndex }] : [],
      ),
    )
    .at(-1);

function endOf(turn: TurnRecord) {
  if (isRunning(turn)) return undefined;
  return turn.status === "completed" ? turn.runFinishedAt : turn.statusAt;
}

function finalReplyOf(turn: TurnRecord, messages: ReadonlyArray<UIMessage>) {
  if (isRunning(turn)) return undefined;
  const marked = messages.filter(({ id }) => id === turn.finalReplyMessageId);
  return lastTextOf(marked) ?? lastTextOf(messages);
}

const showTurn = (turn: TurnRecord, messages: ReadonlyArray<UIMessage>, stoppedByPerson: boolean) =>
  ({
    id: turn.id,
    inputId: turn.inputId,
    status: turn.status,
    startedAt: turn.startedAt ?? null,
    endedAt: endOf(turn) ?? null,
    stoppedByPerson,
    finalReply: finalReplyOf(turn, messages) ?? null,
    failure: turn.status === "completed" ? null : turn.failure,
    messageIds: messages.map(({ id }) => id),
  }) satisfies ThreadTurn;

export function trackTurns() {
  const turns: Array<TurnRecord> = [];
  const byOperation = new Map<string, TurnRecord>();
  const stoppedTurnIds = new Set<string>();

  function change(turn: TurnRecord | undefined, values: Partial<TurnRecord>) {
    if (turn === undefined) return;
    Object.assign(turn, values);
  }

  return {
    start: (operationId: string, inputId: string) => {
      const startsNoTurn = operationId === sessionOperation || byOperation.has(operationId);
      if (startsNoTurn) return;
      const turn: TurnRecord = {
        id: operationId,
        inputId,
        status: "running",
        failure: null,
      };
      turns.push(turn);
      byOperation.set(operationId, turn);
    },
    resume: (operationId: string, resumedFrom: string) => {
      const turn = byOperation.get(resumedFrom);
      if (turn === undefined) return undefined;
      byOperation.set(operationId, turn);
      change(turn, { status: "running", failure: null });
      return turn.inputId;
    },
    runStarted: (operationId: string, at: Date | undefined) => {
      const turn = byOperation.get(operationId);
      change(turn, { startedAt: turn?.startedAt ?? at });
    },
    runFinished: (operationId: string, runFinishedAt: Date | undefined) =>
      change(byOperation.get(operationId), { runFinishedAt }),
    runFailed: (operationId: string, failure: ThreadTurnFailure) =>
      change(byOperation.get(operationId), { failure }),
    finish: (operationId: string, status: ThreadTurnStatus, statusAt: Date | undefined) =>
      change(byOperation.get(operationId), { status, statusAt }),
    settle: (inputId: string, status: ThreadTurnStatus, statusAt: Date | undefined) =>
      change(
        turns.findLast((turn) => turn.inputId === inputId && isRunning(turn)),
        { status, statusAt },
      ),
    stopByPerson: (turnId: string) => stoppedTurnIds.add(turnId),
    markFinalReply: (operationId: string, finalReplyMessageId: string) =>
      change(byOperation.get(operationId), { finalReplyMessageId }),
    turnIdOf: (operationId: string) => byOperation.get(operationId)?.id,
    turnIdOfFact: (operationId: string) => {
      const turn =
        operationId === sessionOperation ? turns.findLast(isRunning) : byOperation.get(operationId);
      return turn?.id;
    },
    timeline: (messagesOf: (turnId: string) => ReadonlyArray<UIMessage>) =>
      turns.map((turn) => showTurn(turn, messagesOf(turn.id), stoppedTurnIds.has(turn.id))),
  };
}
