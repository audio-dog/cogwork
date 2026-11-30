import {
  type BranchName,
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
import { DaemonEventBus } from "./daemon-event-bus";
import { IssueTracker } from "./issue-tracker";
import { findWorkspace } from "./registry-lookup";
import { WorkspaceRegistry } from "./registry-service";
import { RunCancellation, RunControl, type RunControlService } from "./run-control";
import { latestRunWhere, RunLedger, type RunLedgerError } from "./run-ledger";
import { SourceControlProvider } from "./source-control";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { branchBelongsToTicketSlug, ticketSlug, WorktreeManager } from "./worktree";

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

const sourceControlRefusal = (message: string) =>
  Effect.fail(new StartOverRefused({ reason: "source-control-failed", message }));

const startOverComment = "Cogwork started this work item over, so it closed this pull request.";

const noBranch = { branch: null, unpushedCommits: 0 } as const;

const ownsBranch = (item: TrackerItem, branch: BranchName) =>
  item._tag === "Issue" && branchBelongsToTicketSlug(branch, ticketSlug(item.id));

const branchInUse = (item: TrackerItem, branch: BranchName) =>
  new StartOverRefused({
    reason: "run-active",
    message: `A Run of another work item uses branch ${branch}. Wait for it to end, then start over ${keyOf(item)}.`,
  });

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
  const branch = latestRunWhere(runs, (run) => run.branch !== null)?.branch ?? null;
  if (branch === null || !ownsBranch(item, branch)) return null;
  const workspace = findWorkspace(yield* (yield* WorkspaceRegistry).state, item.workspace);
  if (workspace === undefined) return null;
  const isOtherItemRun = (run: RunRecord) =>
    run.workspace === item.workspace && run.branch === branch && !runs.some(({ id }) => id === run.id);
  if ((yield* (yield* RunLedger).runningRuns).some(isOtherItemRun)) return yield* branchInUse(item, branch);
  return { workspace, branch };
});

const cogworkPullRequest = Effect.fn("StartOver.cogworkPullRequest")(function* (item: TrackerItem) {
  const workspace = findWorkspace(yield* (yield* WorkspaceRegistry).state, item.workspace);
  const openedUrls = (yield* (yield* WorkflowArtifactStore).all)
    .filter((artifact) => artifact.kind === "PullRequestOpened" && artifact.origin.item === keyOf(item))
    .map(({ url }) => url);
  const cogworkOpenedNothing = workspace === undefined || openedUrls.length === 0;
  if (cogworkOpenedNothing) return null;
  const pullRequest = yield* (yield* SourceControlProvider).resolvePullRequest(workspace, item);
  const openedByCogwork = pullRequest !== null && openedUrls.includes(pullRequest.url);
  return openedByCogwork ? { workspace, pullRequest } : null;
});

const deleteParkNotices = Effect.fn("StartOver.deleteParkNotices")(
  function* (item: TrackerItem) {
    if (item._tag !== "Issue") return;
    const workspace = findWorkspace(yield* (yield* WorkspaceRegistry).state, item.workspace);
    if (workspace === undefined) return;
    yield* (yield* IssueTracker).deleteParkNotices(workspace, item.id);
  },
  Effect.catchTag("IssueTrackerError", (error) =>
    Effect.logWarning("Start over did not delete the park notices", { message: error.message }),
  ),
);

const previewBranch = Effect.fn("StartOver.previewBranch")(function* (
  item: TrackerItem,
  runs: ReadonlyArray<RunRecord>,
) {
  const target = yield* itemWorktreeTarget(item, runs);
  if (target === null) return noBranch;
  return (yield* (yield* WorktreeManager).itemBranch(target.workspace, target.branch)) ?? noBranch;
});

export const previewStartOver = Effect.fn("Daemon.PreviewStartOver")(
  function* (payload: { readonly item: WorkItemRef }) {
    const item = yield* trackerItemOf(payload.item);
    const runs = yield* (yield* RunLedger).runsForItem(item.workspace, runIdentityOf(item).workItem);
    const pullRequest = (yield* cogworkPullRequest(item))?.pullRequest;
    return {
      runs: runs.length,
      ...(yield* previewBranch(item, runs)),
      pullRequest: pullRequest ? { number: pullRequest.number, url: pullRequest.url } : null,
    };
  },
  Effect.catchTags({
    RunLedgerError: ledgerFailure,
    GitError: (error) => gitRefusal(`Git could not read the item's worktree: ${error.message}`),
    IssueTrackerError: (error) =>
      sourceControlRefusal(`Source control could not read the item's pull request: ${error.message}`),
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
    const pullRequestTarget = yield* cogworkPullRequest(item);
    if (pullRequestTarget !== null) {
      const sourceControl = yield* SourceControlProvider;
      const { workspace, pullRequest } = pullRequestTarget;
      yield* sourceControl.closePullRequest(workspace, pullRequest, startOverComment);
      yield* sourceControl.deleteRemoteBranch(workspace, pullRequest.headBranch);
    }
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
    yield* deleteParkNotices(item);
    yield* (yield* DaemonEventBus).publish({ _tag: "ItemStartedOver", workspace: item.workspace, workItem });
  },
  Effect.catchTags({
    SqlError: (error) => storeFailure(error.message, true),
    RunLedgerError: ledgerFailure,
    GitError: (error) =>
      gitRefusal(
        `Git could not remove the item's worktree or branch: ${error.message}. Cogwork deleted no records.`,
      ),
    IssueTrackerError: (error) =>
      sourceControlRefusal(
        `Source control could not close the item's pull request or delete its branch: ${error.message}. The pull request can be closed already. Cogwork deleted no records.`,
      ),
  }),
);
