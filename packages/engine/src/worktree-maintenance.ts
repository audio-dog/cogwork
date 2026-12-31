import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { WorktreeManager } from "./git/worktree";
import { ticketSlug, worktreePathFor, worktreeRoot } from "./git/worktree-naming";
import { IssueTracker } from "./issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { WorkspaceRegistry } from "./registry-service";
import { RunLedger } from "./run-ledger";
import type { ReadFreshness } from "./shared-read";
import { SourceControlProvider } from "./source-control";

const canonicalWorktreeRoot = Effect.fn("WorktreeMaintenance.canonicalWorktreeRoot")(function* (
  workspace: RegisteredWorkspace,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const configuredPath = path.resolve(
    worktreeRoot(workspace.config.checkoutPath, workspace.config.worktrees),
  );
  return yield* fs.realPath(configuredPath).pipe(
    Effect.match({
      onFailure: () => ({ configuredPath, canonicalPath: configuredPath, resolved: false }),
      onSuccess: (canonicalPath) => ({ configuredPath, canonicalPath, resolved: true }),
    }),
  );
});

const ownedWorktreePaths = Effect.fn("WorktreeMaintenance.ownedWorktreePaths")(function* (
  workspace: RegisteredWorkspace,
  workspaces: ReadonlyArray<RegisteredWorkspace>,
) {
  const ledger = yield* RunLedger;
  const running = yield* ledger.runningRuns;
  const workspaceById = new Map(workspaces.map((candidate) => [candidate.config.id, candidate]));
  const ownershipRoot = yield* canonicalWorktreeRoot(workspace);
  const ownershipPaths = [ownershipRoot.configuredPath, ownershipRoot.canonicalPath];
  const sharesOwnershipRoot = (ownerRoot: typeof ownershipRoot) =>
    !ownerRoot.resolved || !ownershipRoot.resolved || ownerRoot.canonicalPath === ownershipRoot.canonicalPath;
  const retainedRunPaths = (owner: RegisteredWorkspace | undefined, branch: string | null) => {
    if (owner === undefined || branch === null) return Effect.succeed([]);
    return Effect.map(canonicalWorktreeRoot(owner), (ownerRoot) =>
      sharesOwnershipRoot(ownerRoot) ? ownershipPaths.map((root) => worktreePathFor(root, branch)) : [],
    );
  };
  const retained = yield* Effect.forEach(
    running,
    ({ branch, workspace: runWorkspace }) => retainedRunPaths(workspaceById.get(runWorkspace), branch),
    { concurrency: 1 },
  );
  const runningHere = running.filter((run) => run.workspace === workspace.config.id && run.branch !== null);
  const entries = yield* (yield* WorktreeManager).list(workspace);
  const held = entries.filter((entry) => runningHere.some(({ branch }) => branch === entry.branch));
  return [...retained.flat(), ...held.map(({ path }) => path)];
});

const activeBranches = Effect.fn("WorktreeMaintenance.activeBranches")(function* (
  workspace: RegisteredWorkspace,
  freshness: ReadFreshness,
) {
  const tracker = yield* IssueTracker;
  const sourceControl = yield* SourceControlProvider;
  const [items, pullRequestBranches] = yield* Effect.all(
    [tracker.observe(workspace, freshness), sourceControl.openPullRequestBranches(workspace, freshness)],
    { concurrency: 1 },
  );
  return [...items.map(({ id }) => ticketSlug(id)), ...pullRequestBranches];
});

const retentionOf = Effect.fn("WorktreeMaintenance.retentionOf")(function* (
  workspace: RegisteredWorkspace,
  workspaces: ReadonlyArray<RegisteredWorkspace>,
  freshness: ReadFreshness,
) {
  const activeTicketKeys = yield* activeBranches(workspace, freshness);
  // A Run that starts during the list reads owns its worktree, so this read comes after them.
  return { activeTicketKeys, ownedWorktreePaths: yield* ownedWorktreePaths(workspace, workspaces) };
});

const maintainWorkspace = Effect.fn("WorktreeMaintenance.maintainWorkspace")(function* (
  workspace: RegisteredWorkspace,
  workspaces: ReadonlyArray<RegisteredWorkspace>,
) {
  const manager = yield* WorktreeManager;
  const retention = yield* retentionOf(workspace, workspaces, "shared");
  const now = yield* Clock.currentTimeMillis;
  return yield* manager.reconcile(workspace, retention, now, retentionOf(workspace, workspaces, "fresh"));
});

export const maintainWorktrees = Effect.fn("WorktreeMaintenance.maintainWorktrees")(function* () {
  const manager = yield* WorktreeManager;
  const registry = yield* (yield* WorkspaceRegistry).state;
  const managed = registry.workspaces.filter(({ config }) => config.worktrees !== undefined);
  yield* Effect.forEach(
    managed,
    (workspace) =>
      manager.tryWithMaintenanceLock(maintainWorkspace(workspace, registry.workspaces)).pipe(
        Effect.flatMap(
          Option.match({
            onNone: () => Effect.logInfo("worktree maintenance skipped; Run owns a worktree"),
            onSome: (outcome) => Effect.logInfo("worktree maintenance", outcome),
          }),
        ),
        Effect.catchTags({
          GitError: (error) => Effect.logWarning("worktree maintenance failed", { message: error.message }),
          IssueTrackerError: (error) =>
            Effect.logWarning("worktree maintenance skipped; open items unavailable", {
              message: error.message,
            }),
        }),
        Effect.annotateLogs("workspace", workspace.config.id),
        Effect.annotateSpans("workspace", workspace.config.id),
      ),
    { discard: true, concurrency: 1 },
  );
});
