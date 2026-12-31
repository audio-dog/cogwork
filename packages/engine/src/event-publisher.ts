import {
  type ConnectionOverview,
  ContributionSettingDiagnostic,
  ContributionSettingScope,
  type ControlStore as ControlStorePicture,
  contributionSettingApplies,
  type PluginOverview,
  ReadModelItem,
  type ReadyToMergeItem,
  SchedulerQueue,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { DaemonEventBus, DaemonEventInput } from "./daemon-event-bus";
import type { RegistryState } from "./projects/projector";
import { WorkspaceRegistry } from "./projects/registry-service";
import { readyToMergeByWorkspace, schedulerStatsOf, workspaceStatesOf } from "./read-model";
import { Scheduler } from "./scheduler";
import { TriggerObservation } from "./triggers/trigger-observation";

const withoutContributionDiagnostic = ({
  diagnostic: _diagnostic,
  ...row
}: ControlStorePicture["contributionSettings"][number]) => row;

const contributionSettingScopeExists = (
  scope: ControlStorePicture["contributionSettings"][number]["scope"],
  registry: RegistryState,
) =>
  ContributionSettingScope.match(scope, {
    SettingsProfile: () => true,
    PrivateWorkspaceOverlay: ({ workspace: scopeWorkspace }) =>
      registry.workspaces.some((workspace) => workspace.config.id === scopeWorkspace),
  });

const contributionSettingInstalledByPlugin = (
  controlStore: ControlStorePicture,
  row: ControlStorePicture["contributionSettings"][number],
) =>
  controlStore.pluginInstalls.some(({ pluginId }) => row.contribution.id.startsWith(`plugin:${pluginId}/`));

const contributionSettingExistsInWorkspace = (
  registry: RegistryState,
  row: ControlStorePicture["contributionSettings"][number],
) =>
  registry.workspaces.some(
    (workspace) =>
      contributionSettingApplies(row.scope, workspace.config.id) &&
      workspace.contributions.some((contribution) => contribution.id === row.contribution.id),
  );

const contributionSettingExists = (
  controlStore: ControlStorePicture,
  registry: RegistryState,
  row: ControlStorePicture["contributionSettings"][number],
) => {
  if (!contributionSettingScopeExists(row.scope, registry)) return false;
  if (contributionSettingInstalledByPlugin(controlStore, row)) return true;
  return contributionSettingExistsInWorkspace(registry, row);
};

const diagnosedContributionSetting = (
  controlStore: ControlStorePicture,
  registry: RegistryState,
  stored: ControlStorePicture["contributionSettings"][number],
) => {
  const row = withoutContributionDiagnostic(stored);
  if (contributionSettingExists(controlStore, registry, row)) return row;
  return {
    ...row,
    diagnostic: ContributionSettingDiagnostic.make({
      source: "Control store",
      detail: `No loaded MCP server has identity ${row.contribution.id}. The setting remains stored and will apply if the contribution returns.`,
    }),
  };
};

export const controlStoreWithDiagnostics = (controlStore: ControlStorePicture, registry: RegistryState) => {
  const contributionSettings: ControlStorePicture["contributionSettings"] =
    controlStore.contributionSettings.map((stored) =>
      diagnosedContributionSetting(controlStore, registry, stored),
    );
  return {
    ...controlStore,
    contributionSettings,
  } satisfies ControlStorePicture;
};

type ReadyToMergeView = ReadonlyMap<WorkspaceId, ReadonlyArray<ReadyToMergeItem>>;

export const readyToMergeEvents = (view: ReadyToMergeView) =>
  [...view].flatMap(([workspace, items]) =>
    items.map((item) =>
      DaemonEventInput.ItemChanged({
        workspace,
        item: ReadModelItem.cases.ReadyToMerge.make(item, { disableChecks: true }),
      }),
    ),
  );

const removedFromWorkspace = (
  workspace: WorkspaceId,
  items: ReadonlyArray<ReadyToMergeItem>,
  current: ReadonlyArray<ReadyToMergeItem>,
) => {
  const kept = new Set(current.map(({ id }) => id));
  return items.flatMap(({ id }) => (kept.has(id) ? [] : [DaemonEventInput.ItemRemoved({ workspace, id })]));
};

const removedItems = (previous: ReadyToMergeView, current: ReadyToMergeView) =>
  [...previous].flatMap(([workspace, items]) =>
    removedFromWorkspace(workspace, items, current.get(workspace) ?? []),
  );

const sameQueue = Schema.toEquivalence(SchedulerQueue);

export const make = Effect.gen(function* () {
  const scheduler = yield* Scheduler;
  const registry = yield* WorkspaceRegistry;
  const bus = yield* DaemonEventBus;
  const triggerObservation = yield* TriggerObservation;
  const readyToMergeView = yield* Ref.make<ReadyToMergeView>(new Map());
  const queueView = yield* Ref.make<SchedulerQueue>({ queued: [], waiting: [] });

  const publishWorkspaces = Effect.fn("DaemonEventPublisher.publishWorkspaces")(function* () {
    const state = yield* registry.state;
    const read = yield* readyToMergeByWorkspace(state);
    const previous = yield* Ref.get(readyToMergeView);
    const current: ReadyToMergeView = new Map(
      state.workspaces.map(({ config }) => [config.id, read.get(config.id) ?? previous.get(config.id) ?? []]),
    );
    yield* Ref.set(readyToMergeView, current);
    const workspaces = workspaceStatesOf(state, current);
    yield* Effect.forEach(
      workspaces,
      (workspace) => bus.publish(DaemonEventInput.WorkspaceChanged({ workspace })),
      {
        concurrency: 1,
        discard: true,
      },
    );
    yield* Effect.forEach([...removedItems(previous, current), ...readyToMergeEvents(current)], bus.publish, {
      concurrency: 1,
      discard: true,
    });
    return workspaces;
  });

  const publishWorkspaceRemoved = (workspace: WorkspaceId, displayName: string | undefined) =>
    bus.publish(DaemonEventInput.WorkspaceRemoved({ workspace, displayName }));

  const publishScheduler = Effect.fn("DaemonEventPublisher.publishScheduler")(function* () {
    const state = yield* registry.state;
    const config = yield* scheduler.config;
    const stats = schedulerStatsOf(state, config, yield* scheduler.stats);
    yield* bus.publish(DaemonEventInput.SchedulerChanged({ scheduler: stats }));
    return stats;
  });

  const publishQueue = Effect.fn("DaemonEventPublisher.publishQueue")(
    function* () {
      const queue = yield* triggerObservation.queue;
      const previous = yield* Ref.getAndSet(queueView, queue);
      if (sameQueue(previous, queue)) return;
      yield* bus.publish(DaemonEventInput.QueueChanged({ queue }));
    },
    Effect.catch((error) =>
      Effect.logWarning("queue picture read failed; keeping the last picture", { error }),
    ),
  );

  const publishControlStore = Effect.fn("DaemonEventPublisher.publishControlStore")(function* (
    controlStore: ControlStorePicture,
  ) {
    const state = yield* registry.state;
    const diagnosed = controlStoreWithDiagnostics(controlStore, state);
    yield* bus.publish(DaemonEventInput.ControlStoreChanged({ controlStore: diagnosed }));
    return diagnosed;
  });

  const publishPlugins = (plugins: PluginOverview, notices: ReadonlyArray<string> = []) =>
    bus.publish(DaemonEventInput.PluginsChanged({ plugins, notices }));

  const publishConnections = (connections: ConnectionOverview, danglingWorkspaces: readonly WorkspaceId[]) =>
    bus.publish(DaemonEventInput.ConnectionsChanged({ connections, danglingWorkspaces }));

  return {
    readyToMerge: Ref.get(readyToMergeView),
    queue: Ref.get(queueView),
    publishWorkspaces,
    publishWorkspaceRemoved,
    publishScheduler,
    publishQueue,
    publishControlStore,
    publishPlugins,
    publishConnections,
  } as const;
});

export type DaemonEventPublisherService = Effect.Success<typeof make>;

export class DaemonEventPublisher extends Context.Service<
  DaemonEventPublisher,
  DaemonEventPublisherService
>()("@cogwork/engine/event-publisher/DaemonEventPublisher") {}

export const layer = Layer.effect(DaemonEventPublisher, make);
