import * as Stream from "effect/Stream";

import type { WorkItemId, WorkspaceId } from "./base-schemas";
import type { ConnectionOverview } from "./connection";
import type { ControlStore, SchedulerStats, WorkspaceFailureInfo, WorkspaceInfo } from "./daemon";
import { DaemonEvent, type ReadModelItem, type SchedulerQueue, WorkspaceState } from "./daemon-event";
import type { HarnessReadiness } from "./harness";
import type { PluginOverview } from "./plugin";
import type { RunSummary } from "./run";

export interface BoardItem {
  readonly workspace: WorkspaceId;
  readonly item: ReadModelItem;
}

export interface Board {
  readonly items: ReadonlyMap<string, BoardItem>;
  readonly runs: ReadonlyMap<string, RunSummary>;
  readonly workspaces: ReadonlyMap<string, WorkspaceState>;
  readonly scheduler: SchedulerStats | null;
  readonly queue: SchedulerQueue;
  readonly controlStore: ControlStore | null;
  readonly plugins: PluginOverview | null;
  readonly pluginNotices: readonly string[];
  readonly connections: ConnectionOverview | null;
  readonly connectionNotices: readonly WorkspaceId[];
  readonly harnesses: HarnessReadiness | null;
}

export const initialBoard: Board = {
  items: new Map(),
  runs: new Map(),
  workspaces: new Map(),
  scheduler: null,
  queue: { queued: [], waiting: [] },
  controlStore: null,
  plugins: null,
  pluginNotices: [],
  connections: null,
  connectionNotices: [],
  harnesses: null,
};

export const settledRunLimit = 20;

const settled = (run: RunSummary) => run.status !== "running";

const retainRuns = (runs: ReadonlyMap<string, RunSummary>) => {
  const active = [...runs.entries()].filter(([, run]) => !settled(run));
  const recent = [...runs.entries()]
    .filter(([, run]) => settled(run))
    .sort(
      ([, left], [, right]) =>
        (right.endedAtMillis ?? right.startedAtMillis) - (left.endedAtMillis ?? left.startedAtMillis),
    )
    .slice(0, settledRunLimit);
  return new Map([...active, ...recent]);
};

export const itemKey = (workspace: WorkspaceId, id: string) => `${workspace}::${id}`;

export const workspaceKey = (state: WorkspaceState) =>
  WorkspaceState.match(state, {
    Registered: ({ id }) => id,
    Failed: ({ id, source }) => id ?? source,
  });

export const workspaceStateFromInfo = (info: WorkspaceInfo) => ({
  _tag: "Registered" as const,
  id: info.id,
  displayName: info.displayName,
  checkoutPath: info.checkoutPath,
  issueTracker: info.issueTracker,
  record: info.record,
  contributions: info.contributions,
});

export const workspaceFailureState = (failure: WorkspaceFailureInfo) => ({
  _tag: "Failed" as const,
  ...(failure.id ? { id: failure.id } : {}),
  ...(failure.displayName ? { displayName: failure.displayName } : {}),
  source: failure.source,
  message: failure.message,
});

const withoutKey = <A>(items: ReadonlyMap<string, A>, key: string) =>
  new Map([...items].filter(([entryKey]) => entryKey !== key));

const withoutItemRuns = (
  runs: ReadonlyMap<string, RunSummary>,
  workspace: WorkspaceId,
  workItem: WorkItemId,
) => new Map([...runs].filter(([, run]) => run.workspace !== workspace || run.workItem !== workItem));

const withoutWorkspaceItems = (items: ReadonlyMap<string, BoardItem>, workspace: WorkspaceId) =>
  new Map([...items].filter(([, item]) => item.workspace !== workspace));

export const applyDaemonEvent = (board: Board, event: DaemonEvent): Board =>
  DaemonEvent.match(event, {
    SeedEnd: () => board,
    RunActivity: () => board,
    ItemChanged: ({ workspace, item }) => ({
      ...board,
      items: new Map(board.items).set(itemKey(workspace, item.id), { workspace, item }),
    }),
    ItemRemoved: ({ workspace, id }) => ({
      ...board,
      items: withoutKey(board.items, itemKey(workspace, id)),
    }),
    ItemStartedOver: ({ workspace, workItem }) => ({
      ...board,
      runs: withoutItemRuns(board.runs, workspace, workItem),
    }),
    RunChanged: ({ run }) => ({
      ...board,
      runs: retainRuns(new Map(board.runs).set(run.id, run)),
    }),
    WorkspaceChanged: ({ workspace }) => ({
      ...board,
      workspaces: new Map(board.workspaces).set(workspaceKey(workspace), workspace),
    }),
    WorkspaceRemoved: ({ workspace }) => ({
      ...board,
      items: withoutWorkspaceItems(board.items, workspace),
      workspaces: withoutKey(board.workspaces, workspace),
    }),
    ControlStoreChanged: ({ controlStore }) => ({ ...board, controlStore }),
    PluginsChanged: ({ plugins, notices }) => ({ ...board, plugins, pluginNotices: notices }),
    ConnectionsChanged: ({ connections, danglingWorkspaces }) => ({
      ...board,
      connections,
      connectionNotices: danglingWorkspaces,
    }),
    HarnessesChanged: ({ readiness }) => ({ ...board, harnesses: readiness }),
    SchedulerChanged: ({ scheduler }) => ({ ...board, scheduler }),
    QueueChanged: ({ queue }) => ({ ...board, queue }),
    WorkflowChanged: () => board,
    WorkflowDeleted: () => board,
  });

export const liveOnly = <E, R>(events: Stream.Stream<DaemonEvent, E, R>) =>
  events.pipe(Stream.dropUntil(DaemonEvent.guards.SeedEnd));
