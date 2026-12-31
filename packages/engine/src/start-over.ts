import {
  type BranchName,
  ControlStoreFailure,
  isTrackerItem,
  keyOf,
  type RunRecord,
  StartOverRefused,
  type TrackerItem,
  WorkItemId,
  type WorkItemKey,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Schedule from "effect/Schedule";
import * as SqlClient from "effect/sql/SqlClient";

import { ControlStore } from "./control-store";
import { Coordination, type CoordinationError, type CoordinationService } from "./coordination";
import { DaemonEventBus, DaemonEventInput } from "./daemon-event-bus";
import { WorktreeManager } from "./git/worktree";
import { branchBelongsToTicketSlug, ticketSlug } from "./git/worktree-naming";
import { IssueTracker } from "./issue-tracker";
import { findWorkspace } from "./projects/registry-lookup";
import { WorkspaceRegistry } from "./projects/registry-service";
import { RunCancellation, RunControl, type RunControlService } from "./run-control";
import { latestRunWhere, RunLedger, type RunLedgerError } from "./run-ledger";
import { SourceControlProvider } from "./source-control";
import { TriggerObservation } from "./triggers/trigger-observation";
import { TriggerObservationStore } from "./triggers/trigger-observation-store";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { WorkflowRun } from "./workflow-run";

const runEndDeadline = "5 seconds";
const claimReleaseInterval = "25 millis";

const storeFailure = (message: string, retryable: boolean) =>
  ControlStoreFailure.make({ operation: "start over a work item", message, retryable });

const ledgerFailure = (error: RunLedgerError) => Effect.fail(storeFailure(error.message, error.retryable));

const gitRefusal = (message: string) => Effect.fail(new StartOverRefused({ reason: "git-failed", message }));

const sourceControlRefusal = (message: string) =>
  Effect.fail(new StartOverRefused({ reason: "source-control-failed", message }));

const startOverComment = "Cogwork started this work item over, so it closed this pull request.";

const noBranch = { branch: null, unpushedCommits: 0 } as const;

const ownsBranch = (item: TrackerItem, branch: BranchName) =>
  WorkItemRef.guards.Issue(item) && branchBelongsToTicketSlug(branch, ticketSlug(item.id));

const branchInUse = (item: TrackerItem, branch: BranchName) =>
  new StartOverRefused({
    reason: "run-active",
    message: `A Run of another work item uses branch ${branch}. Wait for it to end, then start over ${keyOf(item)}.`,
  });

const trackerItemOf = (item: WorkItemRef) =>
  isTrackerItem(item)
    ? Exit.succeed(item)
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

const runActive = (key: WorkItemKey) =>
  new StartOverRefused({
    reason: "run-active",
    message: `A Run of ${key} is active. Wait for it to end, then start over.`,
  });

const coordinationFailure = (key: WorkItemKey) => (error: CoordinationError) =>
  Effect.fail(error.reason === "claim-held" ? runActive(key) : storeFailure(error.message, error.retryable));

const claimHeld = (coordination: CoordinationService, item: TrackerItem) =>
  coordination.read(item).pipe(
    Effect.map(({ claim }) => claim !== null),
    Effect.catchTag("CoordinationError", coordinationFailure(keyOf(item))),
  );

const awaitClaimRelease = (coordination: CoordinationService, item: TrackerItem) =>
  claimHeld(coordination, item).pipe(
    Effect.repeat({ until: (held) => !held, schedule: Schedule.spaced(claimReleaseInterval) }),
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
  if (branch === null || !ownsBranch(item, branch)) return Option.none();
  const workspace = findWorkspace(yield* (yield* WorkspaceRegistry).state, item.workspace);
  if (workspace === undefined) return Option.none();
  const isOtherItemRun = (run: RunRecord) =>
    run.workspace === item.workspace && run.branch === branch && !runs.some(({ id }) => id === run.id);
  if ((yield* (yield* RunLedger).runningRuns).some(isOtherItemRun)) return yield* branchInUse(item, branch);
  return Option.some({ workspace, branch });
});

const cogworkPullRequest = Effect.fn("StartOver.cogworkPullRequest")(function* (item: TrackerItem) {
  const workspace = findWorkspace(yield* (yield* WorkspaceRegistry).state, item.workspace);
  const openedUrls = (yield* (yield* WorkflowArtifactStore).all)
    .filter((artifact) => artifact.kind === "PullRequestOpened" && artifact.origin.item === keyOf(item))
    .map(({ url }) => url);
  const cogworkOpenedNothing = workspace === undefined || openedUrls.length === 0;
  if (cogworkOpenedNothing) return Option.none();
  const pullRequest = yield* (yield* SourceControlProvider).resolvePullRequest(workspace, item);
  const openedByCogwork = pullRequest !== null && openedUrls.includes(pullRequest.url);
  return openedByCogwork ? Option.some({ workspace, pullRequest }) : Option.none();
});

const deleteParkNotices = Effect.fn("StartOver.deleteParkNotices")(
  function* (item: TrackerItem) {
    if (!WorkItemRef.guards.Issue(item)) return;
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
  if (Option.isNone(target)) return noBranch;
  return (
    (yield* (yield* WorktreeManager).itemBranch(target.value.workspace, target.value.branch)) ?? noBranch
  );
});

export const previewStartOver = Effect.fn("Daemon.PreviewStartOver")(
  function* (payload: { readonly item: WorkItemRef }) {
    const item = yield* trackerItemOf(payload.item);
    const runs = yield* (yield* RunLedger).runsForItem(item.workspace, runIdentityOf(item).workItem);
    const pullRequest = Option.getOrUndefined(yield* cogworkPullRequest(item))?.pullRequest;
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
    const coordination = yield* Coordination;
    const observationStore = yield* TriggerObservationStore;
    const artifacts = yield* WorkflowArtifactStore;
    const runs = yield* ledger.runsForItem(item.workspace, workItem);
    const activeRuns = runs.filter((run) => run.status === "running");
    const worktreeTarget = yield* itemWorktreeTarget(item, runs);
    if (activeRuns.length > 0) {
      yield* Effect.forEach(activeRuns, stopRun(yield* RunControl), { concurrency: 1, discard: true }).pipe(
        Effect.andThen(awaitClaimRelease(coordination, item)),
        Effect.timeoutOrElse({ duration: runEndDeadline, orElse: () => Effect.fail(runDidNotEnd(key)) }),
      );
    }
    if (yield* claimHeld(coordination, item)) return yield* runActive(key);
    const pullRequestTarget = yield* cogworkPullRequest(item);
    if (Option.isSome(pullRequestTarget)) {
      const sourceControl = yield* SourceControlProvider;
      const { workspace, pullRequest } = pullRequestTarget.value;
      yield* sourceControl.closePullRequest(workspace, pullRequest, startOverComment);
      yield* sourceControl.deleteRemoteBranch(workspace, pullRequest.headBranch);
    }
    if (Option.isSome(worktreeTarget)) {
      yield* (yield* WorktreeManager).removeItemWorktree(
        worktreeTarget.value.workspace,
        worktreeTarget.value.branch,
      );
    }
    yield* (yield* TriggerObservation)
      .startOver(
        item,
        coordination
          .startOver(item)
          .pipe(
            Effect.catchTag("CoordinationError", coordinationFailure(key)),
            Effect.andThen(observationStore.removeItem(key)),
            Effect.andThen(plans.removeItem(key)),
            Effect.andThen(artifacts.removePublications(key)),
            Effect.andThen(ledger.deleteRunsForItem(item.workspace, workItem)),
            sql.withTransaction,
            store.withWrite,
          ),
      )
      .pipe(Effect.andThen((yield* WorkflowRun).startOver(key)), Effect.uninterruptible);
    yield* (yield* DaemonEventBus).publish(
      DaemonEventInput.ItemStartedOver({ workspace: item.workspace, workItem }),
    );
    yield* deleteParkNotices(item);
  },
  Effect.catchTags({
    SqlError: (error) => Effect.fail(storeFailure(error.message, true)),
    TriggerObservationStoreError: (error) => Effect.fail(storeFailure(error.message, true)),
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
