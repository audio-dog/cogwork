import * as Effect from "effect/Effect";

import { Coordination, type CoordinationError } from "./coordination";
import type { IssueTrackerError } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { WorkspaceRegistry } from "./registry-service";
import { SourceControlProvider, type StackedOnRecord } from "./source-control";

const logUnchanged = (error: IssueTrackerError | CoordinationError) =>
  Effect.logWarning("stacked-on pull request not checked", { message: error.message });

const checkPullRequest = Effect.fn("CoordinationStackedOn.checkPullRequest")(
  function* (workspace: RegisteredWorkspace, pullRequest: number, records: ReadonlyArray<StackedOnRecord>) {
    const coordination = yield* Coordination;
    const below = yield* (yield* SourceControlProvider).pullRequestState(workspace, pullRequest);
    const isClosed = below.state === "closed";
    const writeClosedFact = isClosed ? coordination.recordStackedOnClosed : coordination.clearStackedOnClosed;
    const behind = records.filter(({ closedAtMillis }) => (closedAtMillis !== null) !== isClosed);
    yield* Effect.forEach(behind, ({ item }) => writeClosedFact(item, pullRequest), {
      concurrency: 1,
      discard: true,
    });
    if (below.state !== "merged") return;
    const { mergedAtMillis } = below;
    yield* Effect.forEach(
      records,
      ({ item }) => coordination.recordStackedOnMerged(item, pullRequest, mergedAtMillis),
      { concurrency: 1, discard: true },
    );
  },
  (effect, _workspace, pullRequest) =>
    effect.pipe(
      Effect.catchTags({ IssueTrackerError: logUnchanged, CoordinationError: logUnchanged }),
      Effect.annotateLogs("pullRequest", pullRequest),
    ),
);

const checkWorkspaceItems = Effect.fn("CoordinationStackedOn.checkWorkspaceItems")(
  function* (workspace: RegisteredWorkspace) {
    const records = yield* (yield* Coordination).stackedOnIn(workspace.config.id);
    const unmerged = records.filter(({ mergedAtMillis }) => mergedAtMillis === null);
    const byPullRequest = Map.groupBy(unmerged, ({ stackedOn }) => stackedOn.pullRequest);
    yield* Effect.forEach(
      byPullRequest,
      ([pullRequest, stacked]) => checkPullRequest(workspace, pullRequest, stacked),
      { concurrency: 1, discard: true },
    );
  },
  (effect, workspace) => Effect.annotateLogs(effect, "workspace", workspace.config.id),
);

export const checkStackedOnPullRequests = Effect.fn("CoordinationStackedOn.checkStackedOnPullRequests")(
  function* () {
    const registry = yield* (yield* WorkspaceRegistry).state;
    yield* Effect.forEach(registry.workspaces, checkWorkspaceItems, { concurrency: 1, discard: true });
  },
);
