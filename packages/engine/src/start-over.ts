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
import * as Option from "effect/Option";
import * as SqlClient from "effect/sql/SqlClient";

import { ControlStore } from "./control-store";
import { RunCancellation, RunControl, type RunControlService } from "./run-control";
import { RunLedger, type RunLedgerService } from "./run-ledger";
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

type TrackerItem = Extract<WorkItemRef, { readonly _tag: "Issue" | "PullRequest" }>;

const trackerItemTags = new Set<WorkItemRef["_tag"]>(["Issue", "PullRequest"]);

const isTrackerItem = (item: WorkItemRef): item is TrackerItem => trackerItemTags.has(item._tag);

const storeFailure = (message: string, retryable: boolean) =>
  ControlStoreFailure.make({ operation: "start over a work item", message, retryable });

const trackerItemOf = (item: WorkItemRef) =>
  isTrackerItem(item)
    ? Effect.succeed(item)
    : Effect.fail(
        new StartOverRefused({
          reason: "not-a-tracker-item",
          message: `${keyOf(item)} is not a GitHub or Linear issue or pull request.`,
        }),
      );

const runActive = (key: WorkItemKey) =>
  new StartOverRefused({
    reason: "run-active",
    message: `A Run of ${key} is active. Wait for it to end, then start over.`,
  });

const runDidNotEnd = (key: WorkItemKey) =>
  new StartOverRefused({
    reason: "run-active",
    message: `A Run of ${key} did not stop in ${runEndDeadline}. Cogwork deleted nothing. Try again.`,
  });

const runsOf = (ledger: RunLedgerService, item: TrackerItem) =>
  ledger
    .runsForItem(item.workspace, WorkItemId.make(keyOf(item)))
    .pipe(Effect.mapError((error) => storeFailure(error.message, error.retryable)));

const awaitRunEnd = RunCancellation.$match({
  NotFound: () => Effect.succeed(true),
  Interrupting: ({ awaitTermination }) =>
    awaitTermination.pipe(Effect.timeoutOption(runEndDeadline), Effect.map(Option.isSome)),
});

const stopRun = (control: RunControlService, key: WorkItemKey) => (run: RunRecord) =>
  control.cancel(run.id).pipe(
    Effect.flatMap(awaitRunEnd),
    Effect.filterOrFail(
      (ended) => ended,
      () => runDidNotEnd(key),
    ),
  );

export const previewStartOver = Effect.fn("Daemon.PreviewStartOver")(function* (payload: {
  readonly item: WorkItemRef;
}) {
  const item = yield* trackerItemOf(payload.item);
  const runs = yield* runsOf(yield* RunLedger, item);
  return { runs: runs.length };
});

export const startOver = Effect.fn("Daemon.StartOver")(function* (payload: { readonly item: WorkItemRef }) {
  const item = yield* trackerItemOf(payload.item);
  const key = keyOf(item);
  const sql = yield* SqlClient.SqlClient;
  const store = yield* ControlStore;
  const plans = yield* WorkflowActionPlanStore;
  const ledger = yield* RunLedger;
  const runs = yield* runsOf(ledger, item);
  yield* Effect.forEach(
    runs.filter((run) => run.status === "running"),
    stopRun(yield* RunControl, key),
    { discard: true },
  );
  yield* sql<{ readonly action: string }>`
    SELECT action FROM coordination_claim_events
    WHERE work_item = ${key}
    ORDER BY sequence DESC
    LIMIT 1
  `.pipe(
    Effect.filterOrFail(
      (latest) => latest[0]?.action !== "claim",
      () => runActive(key),
    ),
    Effect.andThen(
      Effect.forEach(coordinationTables, (table) => sql`DELETE FROM ${sql(table)} WHERE work_item = ${key}`, {
        discard: true,
      }),
    ),
    Effect.andThen(plans.removeItem(key)),
    Effect.andThen(ledger.deleteRunsForItem(item.workspace, WorkItemId.make(key))),
    sql.withTransaction,
    store.withWrite,
    Effect.catchTags({
      SqlError: (error) => Effect.fail(storeFailure(error.message, true)),
      RunLedgerError: (error) => Effect.fail(storeFailure(error.message, error.retryable)),
    }),
  );
});
