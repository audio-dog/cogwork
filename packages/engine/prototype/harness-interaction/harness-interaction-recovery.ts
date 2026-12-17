// PROTOTYPE (#1735), not for a pull request. The decision of the
// `durability.recover` hook for each turn that a daemon stop left (PO-43,
// PO-44, PO-45). Each fact comes from the log.
import type { RecoverDecision } from "@tanstack/ai-harness";
import * as Effect from "effect/Effect";
import type * as SqlClient from "effect/sql/SqlClient";

import type { LiveSession } from "./harness-interaction-state";

export const CHAIN_LIMIT = 3;
export const CHAIN_WINDOW_MS = 5 * 60_000;

/**
 * The place of the run that starts now in its chain of continuations: each
 * run of the input that starts less than 5 minutes after the one before is
 * one more continuation in a row.
 */
export const chainOf = (starts: ReadonlyArray<number>, now: number) => {
  const times = [...starts, now].sort((a, b) => a - b);
  let chain = 0;
  for (
    let index = times.length - 1;
    index > 0 && times[index]! - times[index - 1]! < CHAIN_WINDOW_MS;
    index--
  )
    chain++;
  return chain;
};

export const recoverDecision =
  (deps: {
    readonly sql: SqlClient.SqlClient;
    readonly continuing: Set<string>;
    readonly registry: Map<string, LiveSession>;
  }) =>
  (threadId: string, input: { readonly inputId: string; readonly attempt: number }) =>
    Effect.gen(function* () {
      if (!deps.continuing.has(threadId)) {
        return {
          action: "settle",
          outcome: "failed",
          error: { message: "The daemon stopped, and this thread does not continue (PO-43)." },
        } satisfies RecoverDecision;
      }
      const rows = yield* deps.sql<{ record: string }>`
        SELECT record FROM thread_log_records WHERE log_id = ${`:${threadId}`} ORDER BY seq`.pipe(
        Effect.orElseSucceed(() => [] as Array<{ record: string }>),
      );
      const records = rows.map((row) => JSON.parse(row.record) as Record<string, any>);
      // PO-45: the runs of this input and their times.
      const runIds = new Set(
        records
          .filter((record) => record.type === "harness.run.node" && record.inputId === input.inputId)
          .map((record) => record.runId),
      );
      const starts = records
        .filter((record) => record.type === "harness.run" && runIds.has(record.run?.runId))
        .map((record) => Number(record.run.startedAt));
      const continuations = chainOf(starts, Date.now());
      // PO-44: the adapter wrote this fact when the Harness took the input.
      const taken = rows.some(
        (row) => row.record.includes('"cogwork.input.taken"') && row.record.includes(input.inputId),
      );
      console.error(
        `[prototype] recover ${threadId} input=${input.inputId} attempt=${input.attempt} runs=${starts.length} continuation=${continuations} taken=${taken}`,
      );
      if (continuations > CHAIN_LIMIT) {
        deps.continuing.delete(threadId);
        return {
          action: "settle",
          outcome: "failed",
          error: {
            message: "Three continuations in a row: the thread stops (PO-06, PO-45).",
            code: "continuation_limit",
          },
        } satisfies RecoverDecision;
      }
      const live = deps.registry.get(threadId);
      if (live) live.currentTurn = { inputId: input.inputId, continuation: taken };
      return undefined;
    });
