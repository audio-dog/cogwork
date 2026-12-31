import {
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  type WorkflowOption,
  type WorkflowParameterValue,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";

import type { IssueTrackerError, TrackerItem } from "../issue-tracker/issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "../projector";
import { RequestCaller } from "../request-budget";
import { StackSelection } from "../stack-selection";
import {
  SourceFailure,
  type TriggerEntry,
  type TriggerSourceId,
  type TriggerSubscription,
} from "./trigger-source";
import type { OptionReader } from "./workflow-options";

export const catchUpParameter = {
  id: "catch-up-at-most",
  required: false,
  source: "fixed",
  values: Array.from({ length: 31 }, (_, days) => String(days)),
} as const;

export const liveParameter = (id: string) => ({
  id,
  required: true,
  source: "live" as const,
  values: [],
});

export const triggerEntry = (
  key: string,
  name: string,
  system: "github" | "linear",
  itemKind: "issue" | "pull-request",
  triggerKind: TriggerEntry["triggerKind"],
  parameters: WorkflowCatalogEntry["parameters"],
): TriggerEntry => ({
  key: WorkflowCatalogKey.make(key),
  name,
  kind: "trigger",
  triggerKind,
  system,
  connection: system,
  requires: [],
  parameters,
  itemKind,
  actsOn: [],
  requiresWorkspace: true,
  workspaceSource: null,
  permissionProfile: "read-only",
  agentInputs: [],
  emits: [],
});

export interface ItemFilter<Item> {
  readonly entry: WorkflowCatalogEntry;
  readonly holds: (item: Item) => boolean;
  readonly failureReason: (item: Item) => string | undefined;
}

const issueFilterEntry = (system: "github" | "linear", key: string, name: string): WorkflowCatalogEntry => ({
  key: WorkflowCatalogKey.make(`${system}.${key}`),
  name,
  kind: "filter",
  system,
  connection: system,
  requires: [],
  parameters: [],
  itemKind: "issue",
  actsOn: [],
  requiresWorkspace: true,
  workspaceSource: null,
  permissionProfile: "read-only",
  agentInputs: [],
  emits: [],
});

export const issueNotBlockedFilter = (system: "github" | "linear") =>
  ({
    entry: issueFilterEntry(system, "issue-not-blocked", "Issue is not blocked"),
    holds: ({ openBlockers }) => openBlockers === 0,
    failureReason: ({ openBlockerIds }) =>
      openBlockerIds?.length ? `blocked by ${openBlockerIds.join(", ")}` : undefined,
  }) satisfies ItemFilter<Pick<TrackerItem, "openBlockers" | "openBlockerIds">>;

export const blockersHaveOpenPullRequestsFilter = (system: "github" | "linear") =>
  ({
    entry: issueFilterEntry(system, "blockers-have-open-pull-requests", "Blockers have open pull requests"),
    holds: (selection) => !StackSelection.guards.Wait(selection),
    failureReason: (selection) => (StackSelection.guards.Wait(selection) ? selection.reason : undefined),
  }) satisfies ItemFilter<StackSelection>;

export const conditionEntryKeys = (entries: ReadonlyArray<TriggerEntry>) =>
  new Set(entries.flatMap(({ key, triggerKind }) => (triggerKind === "condition" ? [key] : [])));

// A condition or a filter can hold while the item does not change again (a poll missed it, its
// blocker closed), so a modified-since read never sees it; these labels are read in full each poll.
export const labelsReadEveryPoll = (
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
  subscriptions: ReadonlyArray<TriggerSubscription>,
) => [
  ...new Set(
    subscriptions
      .filter(({ entry, filters }) => conditionEntries.has(entry) || filters.length > 0)
      .flatMap(({ parameters }) => parameterValue(parameters, "label") ?? []),
  ),
];

interface IssueSnapshot {
  readonly id: string;
  readonly open: boolean;
  readonly labels: ReadonlyArray<string>;
}

const issueEndRules: ReadonlyArray<{
  readonly holds: (issue: IssueSnapshot, label: string) => boolean;
  readonly reason: (issue: IssueSnapshot, label: string) => string;
}> = [
  { holds: ({ open }) => !open, reason: ({ id }) => `${id} is closed` },
  {
    holds: ({ labels }, label) => !labels.includes(label),
    reason: ({ id }, label) => `${id} no longer has label ${label}`,
  },
];

export const issueEndReason = (subscription: TriggerSubscription, issue: IssueSnapshot) => {
  const label = parameterValue(subscription.parameters, "label") ?? "";
  return issueEndRules.find(({ holds }) => holds(issue, label))?.reason(issue, label) ?? null;
};

const filterVerdictOf = <Item>(item: Item, { entry, holds, failureReason }: ItemFilter<Item>) => {
  const isHeld = holds(item);
  return { filter: entry.key, holds: isHeld, reason: isHeld ? null : (failureReason(item) ?? null) };
};

export const filterVerdictsOf = <Item>(filters: ReadonlyArray<ItemFilter<Item>>, item: Item) =>
  filters.map((filter) => filterVerdictOf(item, filter));

export const sourceFailure = (source: TriggerSourceId, error: IssueTrackerError) =>
  new SourceFailure({
    source,
    reason: error.reason === "rate-limited" || error.reason === "auth" ? error.reason : "unavailable",
    retryAfterMillis: error.retryAfterMillis ?? null,
    message: error.message,
  });

export const workspaceOptionReader =
  (
    source: TriggerSourceId,
    registry: Effect.Effect<RegistryState>,
    names: (
      workspace: RegisteredWorkspace,
    ) => Effect.Effect<ReadonlyArray<string>, IssueTrackerError, RequestCaller>,
  ): OptionReader =>
  (workspace) =>
    Effect.gen(function* () {
      if (workspace === undefined) return [];
      const state = yield* registry;
      const registered = state.workspaces.find(({ config }) => config.id === workspace);
      if (!registered) return [];
      const listed = yield* names(registered);
      return [...new Set(listed)].map(
        (name) => ({ value: name, name, listedIn: [workspace] }) satisfies WorkflowOption,
      );
    }).pipe(
      Effect.mapError((error) => sourceFailure(source, error)),
      Effect.provideService(RequestCaller, "run-critical"),
    );

export const parameterValue = (parameters: ReadonlyArray<WorkflowParameterValue>, id: string) =>
  parameters.find((parameter) => parameter.id === id)?.value;

export const providerSubject = (title: string | undefined, url: string | null) => {
  const trimmed = title?.trim();
  if (!trimmed) return undefined;
  return { title: trimmed, url: url?.trim() || null };
};

export const providerModifiedSinceGraceMillis = 30_000;
export const providerPollInterval = Duration.seconds(60);
export const fullPassPolls =
  Duration.toMillis(Duration.minutes(15)) / Duration.toMillis(providerPollInterval);
const pollIntervalMillis = Duration.toMillis(providerPollInterval);
const zeroCatchUpGraceMillis = pollIntervalMillis + providerModifiedSinceGraceMillis;

export const providerCursorAfterRead = (cursor: number | undefined, startedAtMillis: number) =>
  Math.max(cursor ?? 0, startedAtMillis);

export const catchUpSince = (
  parameters: ReadonlyArray<WorkflowParameterValue>,
  switchedOnAt: number,
  now: number,
) => {
  const configured = Number(parameterValue(parameters, "catch-up-at-most") ?? "7");
  const days = Number.isInteger(configured) && configured >= 0 && configured <= 30 ? configured : 7;
  const windowMillis = days === 0 ? zeroCatchUpGraceMillis : days * 86_400_000;
  return Math.max(switchedOnAt, now - windowMillis);
};

export const workspaceSubscriptions = <A extends { readonly workspaces: ReadonlyArray<WorkspaceId> }>(
  workspace: WorkspaceId,
  subscriptions: ReadonlyArray<A>,
) => subscriptions.filter(({ workspaces }) => workspaces.includes(workspace));

export const isolateProviderItemRead = <A, R>(
  details: { readonly source: TriggerSourceId; readonly workspace: WorkspaceId; readonly item: string },
  read: Effect.Effect<A, IssueTrackerError, R>,
) =>
  read.pipe(
    Effect.tapError((error) =>
      Effect.logWarning("provider item read failed; reading it again next poll", {
        ...details,
        message: error.message,
      }),
    ),
    Effect.mapError((error) => ({
      item: details.item,
      message: `${details.item}: ${error.message} (workspace ${details.workspace})`,
    })),
    Effect.result,
  );
