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
import { findWorkspace } from "./registry-lookup";
import { WorkspaceRegistry } from "./registry-service";
import { RunCancellation, RunControl, type RunControlService } from "./run-control";
import { RunLedger, type RunLedgerError } from "./run-ledger";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { WorktreeManager } from "./worktree";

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

const gitRefusal = (message: string) => Effect.fail(new StartOverRefused({ reason: "git-failed", message }));

const noWorktree = { branch: null, unpushedCommits: 0 } as const;

const latestBranchOf = (runs: ReadonlyArray<RunRecord>) =>
  runs
    .filter((run) => run.branch !== null)
    .toSorted((left, right) => right.startedAtMillis - left.startedAtMillis)
    .at(0)?.branch ?? null;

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

const refuseWhileClaimed = (sql: SqlClient.SqlClient, key: WorkItemKey) =>
  claimHeld(sql, key).pipe(
    Effect.filterOrFail(
      (held) => !held,
      () =>
        new StartOverRefused({
          reason: "run-active",
          message: `A Run of ${key} is active. Wait for it to end, then start over.`,
        }),
    ),
  );

const stopRun = (control: RunControlService) => (run: RunRecord) =>
  control.cancel(run.id).pipe(
    Effect.flatMap(
      RunCancellation.$match({
        NotFound: () => Effect.void,
        Interrupting: ({ awaitTermination }) => awaitTermination,
      }),
    ),
  );

const itemWorktreeTarget = Effect.fn("StartOver.itemWorktreeTarget")(function* (
  item: TrackerItem,
  runs: ReadonlyArray<RunRecord>,
) {
  const branch = latestBranchOf(runs);
  const workspace = findWorkspace(yield* (yield* WorkspaceRegistry).state, item.workspace);
  if (branch === null || workspace === undefined) return null;
  return { workspace, branch };
});

const previewWorktree = Effect.fn("StartOver.previewWorktree")(function* (
  item: TrackerItem,
  runs: ReadonlyArray<RunRecord>,
) {
  const target = yield* itemWorktreeTarget(item, runs);
  if (target === null) return noWorktree;
  return (yield* (yield* WorktreeManager).itemWorktree(target.workspace, target.branch)) ?? noWorktree;
});

export const previewStartOver = Effect.fn("Daemon.PreviewStartOver")(
  function* (payload: { readonly item: WorkItemRef }) {
    const item = yield* trackerItemOf(payload.item);
    const runs = yield* (yield* RunLedger).runsForItem(item.workspace, runIdentityOf(item).workItem);
    return { runs: runs.length, ...(yield* previewWorktree(item, runs)) };
  },
  Effect.catchTags({
    RunLedgerError: ledgerFailure,
    GitError: (error) => gitRefusal(`Git could not read the item's worktree: ${error.message}`),
  }),
);

export const startOver = Effect.fn("Daemon.StartOver")(
  function* (payload: { readonly item: WorkItemRef }) {
    const item = yield* trackerItemOf(payload.item);
    const { key, workItem } = runIdentityOf(item);
    const sql = yield* SqlClient.SqlClient;
    const store = yield* ControlStore;
    const plans = yield* WorkflowActionPlanStore;
    const ledger = yield* RunLedger;
    const runs = yield* ledger.runsForItem(item.workspace, workItem);
    const activeRuns = runs.filter((run) => run.status === "running");
    const worktreeTarget = yield* itemWorktreeTarget(item, runs);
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
    yield* refuseWhileClaimed(sql, key);
    if (worktreeTarget !== null) {
      yield* (yield* WorktreeManager).removeItemWorktree(worktreeTarget.workspace, worktreeTarget.branch);
    }
    yield* refuseWhileClaimed(sql, key).pipe(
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
  Effect.catchTags({
    SqlError: (error) => storeFailure(error.message, true),
    RunLedgerError: ledgerFailure,
    GitError: (error) =>
      gitRefusal(
        `Git could not remove the item's worktree or branch: ${error.message}. Cogwork deleted no records. Try again.`,
      ),
  }),
);
