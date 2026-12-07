import * as Effect from "effect/Effect";

import { Coordination, type CoordinationError } from "./coordination";
import type { IssueTrackerError } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { WorkspaceRegistry } from "./registry-service";
import { SourceControlProvider, type StackedOnRecord } from "./source-control";

const logUnchanged = (error: IssueTrackerError | CoordinationError) =>
  Effect.logWarning("stacked-on pull request not checked", { message: error.message });

const parkWhenClosed = Effect.fn("CoordinationStackedOn.parkWhenClosed")(
  function* (workspace: RegisteredWorkspace, pullRequest: number, records: ReadonlyArray<StackedOnRecord>) {
    const coordination = yield* Coordination;
    const below = yield* (yield* SourceControlProvider).pullRequestState(workspace, pullRequest);
    if (below.state !== "closed") return;
    yield* Effect.forEach(records, ({ item }) => coordination.recordStackedOnClosed(item, pullRequest), {
      concurrency: 1,
      discard: true,
    });
  },
  (effect, _workspace, pullRequest) =>
    effect.pipe(
      Effect.catchTags({ IssueTrackerError: logUnchanged, CoordinationError: logUnchanged }),
      Effect.annotateLogs("pullRequest", pullRequest),
    ),
);

const parkWorkspaceItems = Effect.fn("CoordinationStackedOn.parkWorkspaceItems")(
  function* (workspace: RegisteredWorkspace) {
    const records = yield* (yield* Coordination).stackedOnIn(workspace.config.id);
    const byPullRequest = Map.groupBy(records, ({ stackedOn }) => stackedOn.pullRequest);
    yield* Effect.forEach(
      byPullRequest,
      ([pullRequest, stacked]) => parkWhenClosed(workspace, pullRequest, stacked),
      { concurrency: 1, discard: true },
    );
  },
  (effect, workspace) =>
    effect.pipe(
      Effect.catchTag("CoordinationError", logUnchanged),
      Effect.annotateLogs("workspace", workspace.config.id),
    ),
);

export const parkItemsStackedOnClosed = Effect.fn("CoordinationStackedOn.parkItemsStackedOnClosed")(
  function* () {
    const registry = yield* (yield* WorkspaceRegistry).state;
    yield* Effect.forEach(registry.workspaces, parkWorkspaceItems, { concurrency: 1, discard: true });
  },
);
