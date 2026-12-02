import {
  keyOf,
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  type WorkflowOption,
  type WorkflowParameterValue,
  type WorkItemKey,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import type { IssueTrackerError, TrackerItem } from "./issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "./projector";
import {
  type ConditionState,
  isConditionState,
  Recheck,
  SourceFailure,
  type TriggerEntry,
  type TriggerEvent,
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

export const issueNotBlockedFilter = (system: "github" | "linear") =>
  ({
    entry: {
      key: WorkflowCatalogKey.make(`${system}.issue-not-blocked`),
      name: "Issue is not blocked",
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
    },
    holds: ({ openBlockers }) => openBlockers === 0,
    failureReason: ({ openBlockerIds }) =>
      openBlockerIds?.length ? `blocked by ${openBlockerIds.join(", ")}` : undefined,
  }) satisfies ItemFilter<Pick<TrackerItem, "openBlockers" | "openBlockerIds">>;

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

interface IssueSnapshot<Item> {
  readonly id: string;
  readonly open: boolean;
  readonly labels: ReadonlyArray<string>;
  readonly item: Item;
}

interface IssueFacts extends Omit<IssueSnapshot<unknown>, "item"> {
  readonly label: string;
  readonly failed: ReadonlyArray<WorkflowCatalogEntry>;
}

const issueRecheckRules: ReadonlyArray<{
  readonly holds: (facts: IssueFacts) => boolean;
  readonly make: (facts: IssueFacts) => Recheck;
}> = [
  { holds: ({ open }) => !open, make: ({ id }) => Recheck.Ended({ reason: `${id} is closed` }) },
  {
    holds: ({ labels, label }) => !labels.includes(label),
    make: ({ id, label }) => Recheck.Ended({ reason: `${id} no longer has label ${label}` }),
  },
  {
    holds: ({ failed }) => failed.length > 0,
    make: ({ id, failed }) =>
      Recheck.Waiting({ reason: `${id} fails ${failed.map(({ name }) => name).join(", ")}` }),
  },
];

export const recheckIssue = <Item>(
  filters: ReadonlyArray<ItemFilter<Item>>,
  subscription: TriggerSubscription,
  { item, ...issue }: IssueSnapshot<Item>,
) => {
  const facts: IssueFacts = {
    ...issue,
    label: parameterValue(subscription.parameters, "label") ?? "",
    failed: filters.flatMap(({ entry, holds }) =>
      subscription.filters.includes(entry.key) && !holds(item) ? [entry] : [],
    ),
  };
  return issueRecheckRules.find(({ holds }) => holds(facts))?.make(facts) ?? Recheck.Matches();
};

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
    names: (workspace: RegisteredWorkspace) => Effect.Effect<ReadonlyArray<string>, IssueTrackerError>,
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
    }).pipe(Effect.mapError((error) => sourceFailure(source, error)));

export const parameterValue = (parameters: ReadonlyArray<WorkflowParameterValue>, id: string) =>
  parameters.find((parameter) => parameter.id === id)?.value;

export const providerSubject = (title: string | undefined, url: string | null) => {
  const trimmed = title?.trim();
  if (!trimmed) return undefined;
  return { title: trimmed, url: url?.trim() || null };
};

export const providerModifiedSinceGraceMillis = 30_000;
export const providerPollInterval = Duration.seconds(60);
const zeroCatchUpGraceMillis = Duration.toMillis(providerPollInterval) + providerModifiedSinceGraceMillis;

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
  read: Effect.Effect<ReadonlyArray<A>, IssueTrackerError, R>,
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

export interface ProviderPollCheckpoint<Cursor> {
  readonly cursors: ReadonlyMap<WorkspaceId, Cursor>;
}

export interface ProviderPollRead<
  Cursor,
  Report extends ConditionState | TriggerEvent,
> extends ProviderPollCheckpoint<Cursor> {
  readonly events: ReadonlyArray<Report>;
}

interface ProviderPollState<
  Cursor,
  Report extends ConditionState | TriggerEvent,
> extends ProviderPollCheckpoint<Cursor> {
  readonly pending: ReadonlyArray<Report>;
  readonly admitted: number;
}

export type ReportedStates = ReadonlyMap<WorkItemKey, ConditionState>;

export interface WorkspaceConditions {
  readonly workspace: WorkspaceId;
  readonly states: ReadonlyArray<ConditionState>;
  readonly unread: ReadonlySet<WorkItemKey> | "every item";
}

const changedStates = (reported: ReportedStates, read: WorkspaceConditions) => {
  const current = new Map(read.states.map((state) => [keyOf(state.key), state] as const));
  const isEnded = (item: WorkItemKey, state: ConditionState) =>
    state.workspace === read.workspace &&
    !current.has(item) &&
    read.unread !== "every item" &&
    !read.unread.has(item);
  const ended = [...reported].flatMap(([item, state]) =>
    isEnded(item, state) ? [[item, { ...state, conditions: [] }] as const] : [],
  );
  return [...current, ...ended].filter(([item, state]) => !Equal.equals(reported.get(item), state));
};

const reportChanges = (previous: ReportedStates, reads: ReadonlyArray<WorkspaceConditions>) => {
  const changed = reads.flatMap((read) => changedStates(previous, read));
  const held = [...new Map([...previous, ...changed])].filter(([, state]) => state.conditions.length > 0);
  return [changed.map(([, state]) => state), new Map(held)] as const;
};

export const changedConditionStates = (
  reported: Ref.Ref<ReportedStates>,
  reads: ReadonlyArray<WorkspaceConditions>,
) => Ref.modify(reported, (previous) => reportChanges(previous, reads));

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));
const jsonText = (value: TriggerEvent["target"] | TriggerEvent["parameters"] | null) =>
  Option.getOrThrow(encodeJson(value));

const eventIdentity = (event: TriggerEvent) =>
  `${keyOf(event.key)}:${event.entry}:${event.workspace}:${event.revision}:${jsonText(event.target ?? null)}:${jsonText(event.parameters ?? [])}`;

const reportIdentity = (report: ConditionState | TriggerEvent) =>
  isConditionState(report) ? `condition-state:${keyOf(report.key)}` : eventIdentity(report);

const reportOrder = (report: ConditionState | TriggerEvent) =>
  isConditionState(report) ? 0 : report.atMillis;

const uniqueReports = <Report extends ConditionState | TriggerEvent>(reports: ReadonlyArray<Report>) =>
  [...new Map(reports.map((report) => [reportIdentity(report), report])).values()].sort(
    (left, right) => reportOrder(left) - reportOrder(right),
  );

const poll = <Cursor, Report extends ConditionState | TriggerEvent, R>(
  source: TriggerSourceId,
  state: Ref.Ref<ProviderPollState<Cursor, Report>>,
  read: (
    checkpoint: ProviderPollCheckpoint<Cursor>,
  ) => Effect.Effect<ProviderPollRead<Cursor, Report>, IssueTrackerError, R>,
) => {
  const refill = (checkpoint: ProviderPollCheckpoint<Cursor>) =>
    read(checkpoint).pipe(
      Effect.map(({ events, cursors }) => ({ cursors, pending: uniqueReports(events), admitted: 0 })),
    );
  return Ref.get(state).pipe(
    Effect.map((current) => ({ ...current, pending: current.pending.slice(current.admitted), admitted: 0 })),
    Effect.filterOrElse((current) => current.pending.length > 0, refill),
    Effect.tap((next) => Ref.set(state, next)),
    Effect.map(({ pending }) => pending),
    Effect.mapError((error) => sourceFailure(source, error)),
  );
};

// The stream pulls a report only after Trigger observation has admitted the one before it, so the
// count of pulled reports is the count admitted; an interrupted admission emits the rest again.
const admitInOrder = <Cursor, Report extends ConditionState | TriggerEvent>(
  state: Ref.Ref<ProviderPollState<Cursor, Report>>,
  reports: ReadonlyArray<Report>,
) => {
  const setAdmitted = (admitted: number) => Ref.update(state, (current) => ({ ...current, admitted }));
  return Stream.fromIterable(reports.entries(), { chunkSize: 1 }).pipe(
    Stream.mapEffect(([admitted, report]) => Effect.as(setAdmitted(admitted), report)),
    Stream.concat(Stream.drain(Stream.fromEffect(setAdmitted(reports.length)))),
  );
};

export const providerPollingStream = <Cursor, Report extends ConditionState | TriggerEvent = TriggerEvent>(
  source: TriggerSourceId,
) => {
  const state = Ref.makeUnsafe<ProviderPollState<Cursor, Report>>({
    cursors: new Map(),
    pending: [],
    admitted: 0,
  });
  return <R>(
    read: (
      checkpoint: ProviderPollCheckpoint<Cursor>,
    ) => Effect.Effect<ProviderPollRead<Cursor, Report>, IssueTrackerError, R>,
  ) =>
    Stream.fromEffect(poll(source, state, read)).pipe(
      Stream.repeat(Schedule.spaced(providerPollInterval)),
      Stream.flatMap((reports) => admitInOrder(state, reports)),
    );
};
