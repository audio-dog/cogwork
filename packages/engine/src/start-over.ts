import {
  ControlStoreFailure,
  keyOf,
  type RunRecord,
  StartOverRefused,
  WorkItemId,
  type WorkItemKey,
  type WorkItemRef,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Schedule from "effect/Schedule";
import * as SqlClient from "effect/sql/SqlClient";

import { ControlStore } from "./control-store";
import { RunCancellation, RunControl, type RunControlService } from "./run-control";
import { RunLedger, type RunLedgerError } from "./run-ledger";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";

const coordinationTables = [
  "trigger_admissions",
  "coordination_source_revisions",
  "coordination_claim_events",
  "coordination_attempts",
  "coordination_parks",
  "coordination_handbacks",
  "coordination_items",
] as const;

const runEndDeadline = "5 seconds";
const claimReleaseInterval = "25 millis";

type TrackerItem = Extract<WorkItemRef, { readonly _tag: "Issue" | "PullRequest" }>;

const isTrackerItem = (item: WorkItemRef): item is TrackerItem =>
  item._tag === "Issue" || item._tag === "PullRequest";

const storeFailure = (message: string, retryable: boolean) =>
  Effect.fail(ControlStoreFailure.make({ operation: "start over a work item", message, retryable }));

const ledgerFailure = (error: RunLedgerError) => storeFailure(error.message, error.retryable);

const trackerItemOf = (item: WorkItemRef) =>
  isTrackerItem(item)
    ? Effect.succeed(item)
    : Effect.fail(
        new StartOverRefused({
          reason: "not-a-tracker-item",
          message: `${keyOf(item)} is not a GitHub or Linear issue or pull request.`,
        }),
      );

const runIdentityOf = (item: TrackerItem) => ({
  key: keyOf(item),
  workItem: WorkItemId.make(keyOf(item)),
});

const runDidNotEnd = (key: WorkItemKey) =>
  new StartOverRefused({
    reason: "run-active",
    message: `A Run of ${key} did not stop in ${runEndDeadline}. Cogwork deleted nothing. Try again.`,
  });

const claimHeld = (sql: SqlClient.SqlClient, key: WorkItemKey) =>
  sql<{ readonly action: string }>`
    SELECT action FROM coordination_claim_events
    WHERE work_item = ${key}
    ORDER BY sequence DESC
    LIMIT 1
  `.pipe(Effect.map((latest) => latest[0]?.action === "claim"));

const stopRun = (control: RunControlService) => (run: RunRecord) =>
  control.cancel(run.id).pipe(
    Effect.flatMap(
      RunCancellation.$match({
        NotFound: () => Effect.void,
        Interrupting: ({ awaitTermination }) => awaitTermination,
      }),
    ),
  );

export const previewStartOver = Effect.fn("Daemon.PreviewStartOver")(
  function* (payload: { readonly item: WorkItemRef }) {
    const item = yield* trackerItemOf(payload.item);
    const runs = yield* (yield* RunLedger).runsForItem(item.workspace, runIdentityOf(item).workItem);
    return { runs: runs.length };
  },
  Effect.catchTag("RunLedgerError", ledgerFailure),
);

export const startOver = Effect.fn("Daemon.StartOver")(
  function* (payload: { readonly item: WorkItemRef }) {
    const item = yield* trackerItemOf(payload.item);
    const { key, workItem } = runIdentityOf(item);
    const sql = yield* SqlClient.SqlClient;
    const store = yield* ControlStore;
    const plans = yield* WorkflowActionPlanStore;
    const ledger = yield* RunLedger;
    const activeRuns = (yield* ledger.runsForItem(item.workspace, workItem)).filter(
      (run) => run.status === "running",
    );
    if (activeRuns.length > 0) {
      yield* Effect.forEach(activeRuns, stopRun(yield* RunControl), { discard: true }).pipe(
        Effect.andThen(
          claimHeld(sql, key).pipe(
            Effect.repeat({ until: (held) => !held, schedule: Schedule.spaced(claimReleaseInterval) }),
          ),
        ),
        Effect.timeoutOrElse({ duration: runEndDeadline, orElse: () => Effect.fail(runDidNotEnd(key)) }),
      );
    }
    yield* claimHeld(sql, key).pipe(
      Effect.filterOrFail(
        (held) => !held,
        () =>
          new StartOverRefused({
            reason: "run-active",
            message: `A Run of ${key} is active. Wait for it to end, then start over.`,
          }),
      ),
      Effect.andThen(
        Effect.forEach(
          coordinationTables,
          (table) => sql`DELETE FROM ${sql(table)} WHERE work_item = ${key}`,
          {
            discard: true,
          },
        ),
      ),
      Effect.andThen(plans.removeItem(key)),
      Effect.andThen(ledger.deleteRunsForItem(item.workspace, workItem)),
      sql.withTransaction,
      store.withWrite,
    );
  },
  Effect.catchTags({ SqlError: (error) => storeFailure(error.message, true), RunLedgerError: ledgerFailure }),
);
