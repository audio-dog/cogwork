import {
  keyOf,
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  type WorkflowOption,
  type WorkflowParameterValue,
  type WorkItemKey,
  type WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import type { IssueTrackerError, TrackerItem } from "./issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "./projector";
import { StackSelection } from "./stack-selection";
import {
  type ConditionState,
  isConditionState,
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

type ReportedStates = ReadonlyMap<WorkItemKey, ConditionState>;

export interface WorkspaceConditions {
  readonly workspace: WorkspaceId;
  readonly states: ReadonlyArray<ConditionState>;
  readonly unread: ReadonlySet<WorkItemKey> | "every item";
}

export interface ProviderPollRead<Cursor> extends ProviderPollCheckpoint<Cursor> {
  readonly events: ReadonlyArray<TriggerEvent>;
  readonly conditions: ReadonlyArray<WorkspaceConditions>;
}

interface ProviderPollState<Cursor> extends ProviderPollCheckpoint<Cursor> {
  readonly reported: ReportedStates;
  readonly pending: ReadonlyArray<ConditionState | TriggerEvent>;
  readonly admitted: number;
}

const changedStates = (reported: ReportedStates, read: WorkspaceConditions, everyState: boolean) => {
  const current = new Map(read.states.map((state) => [keyOf(state.key), state] as const));
  const isEnded = (item: WorkItemKey, state: ConditionState) =>
    state.workspace === read.workspace &&
    !current.has(item) &&
    read.unread !== "every item" &&
    !read.unread.has(item);
  const ended = [...reported].flatMap(([item, state]) =>
    isEnded(item, state) ? [{ ...state, conditions: [] }] : [],
  );
  const changed = [...current].flatMap(([item, state]) =>
    everyState || !Equal.equals(reported.get(item), state) ? [state] : [],
  );
  return [...changed, ...ended];
};

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));
const jsonText = (value: TriggerEvent["target"] | TriggerEvent["parameters"] | null) =>
  Option.getOrThrow(encodeJson(value));

const eventIdentity = (event: TriggerEvent) =>
  `${keyOf(event.key)}:${event.entry}:${event.workspace}:${event.revision}:${jsonText(event.target ?? null)}:${jsonText(event.parameters ?? [])}`;

const reportIdentity = (report: ConditionState | TriggerEvent) =>
  isConditionState(report) ? `condition-state:${keyOf(report.key)}` : eventIdentity(report);

const reportOrder = (report: ConditionState | TriggerEvent) =>
  isConditionState(report) ? 0 : report.atMillis;

const uniqueReports = (reports: ReadonlyArray<ConditionState | TriggerEvent>) =>
  [...new Map(reports.map((report) => [reportIdentity(report), report])).values()].sort(
    (left, right) => reportOrder(left) - reportOrder(right),
  );

const stateAfterRead = <Cursor>(
  previous: ReportedStates,
  { events, conditions, cursors }: ProviderPollRead<Cursor>,
  everyState: boolean,
): ProviderPollState<Cursor> => {
  const changed = conditions.flatMap((read) => changedStates(previous, read, everyState));
  const updated = new Map([...previous, ...changed.map((state) => [keyOf(state.key), state] as const)]);
  return {
    cursors,
    reported: new Map([...updated].filter(([, state]) => state.conditions.length > 0)),
    pending: uniqueReports([...changed, ...events]),
    admitted: 0,
  };
};

const pendingAfter = <Cursor, R>(
  source: TriggerSourceId,
  state: Ref.Ref<ProviderPollState<Cursor>>,
  refill: (
    current: ProviderPollState<Cursor>,
  ) => Effect.Effect<ProviderPollState<Cursor>, IssueTrackerError, R>,
) =>
  Ref.updateAndGet(state, (current) => ({
    ...current,
    pending: current.pending.slice(current.admitted),
    admitted: 0,
  })).pipe(
    Effect.filterOrElse((current) => current.pending.length > 0, refill),
    Effect.map(({ pending }) => pending),
    Effect.mapError((error) => sourceFailure(source, error)),
  );

// A restarted observation holds none of the states its Trigger observation still holds, so its first
// read reports every current state; ended states come from what the source reported before.
const poll = <Cursor, R>(
  source: TriggerSourceId,
  state: Ref.Ref<ProviderPollState<Cursor>>,
  firstRead: Ref.Ref<boolean>,
  read: (
    checkpoint: ProviderPollCheckpoint<Cursor>,
  ) => Effect.Effect<ProviderPollRead<Cursor>, IssueTrackerError, R>,
) =>
  // The reports are compared with the state at the write, not at the start of the read: a Start over
  // that arrives during the read drops a report, and the write must not put it back.
  pendingAfter(source, state, (current) =>
    Effect.zip(read(current), Ref.getAndSet(firstRead, false)).pipe(
      Effect.flatMap(([polled, everyState]) =>
        Ref.updateAndGet(state, (latest) => stateAfterRead(latest.reported, polled, everyState)),
      ),
    ),
  );

export interface ItemReport {
  readonly workspace: WorkspaceId;
  readonly states: ReadonlyArray<ConditionState>;
  readonly events: ReadonlyArray<TriggerEvent>;
}

export const itemReportOf = (
  workspace: WorkspaceId,
  observed: ReadonlyArray<{
    readonly state: ConditionState;
    readonly events: ReadonlyArray<TriggerEvent>;
  }>,
) =>
  Option.some<ItemReport>({
    workspace,
    states: observed.map(({ state }) => state),
    events: observed.flatMap(({ events }) => events),
  });

export type ItemReportRead<R> = (
  item: WorkItemRef,
) => Effect.Effect<Option.Option<ItemReport>, IssueTrackerError, R>;

interface ReadItem {
  readonly item: WorkItemKey;
  readonly report: ItemReport;
}

const itemConditions = (reported: ReportedStates, { item, report }: ReadItem): WorkspaceConditions => ({
  workspace: report.workspace,
  states: report.states.filter(({ conditions }) => conditions.length > 0),
  unread: new Set([...reported.keys()].filter((key) => key !== item)),
});

const skipUnreadItem = (source: TriggerSourceId, item: WorkItemRef) => (error: IssueTrackerError) =>
  Effect.logWarning("provider item read failed; reading it again next poll", {
    source,
    item: keyOf(item),
    message: error.message,
  }).pipe(Effect.as(Option.none<ItemReport>()));

const readItemReports = <R>(
  source: TriggerSourceId,
  items: ReadonlyArray<WorkItemRef>,
  readReport: ItemReportRead<R>,
) =>
  Effect.forEach(
    [...new Map(items.map((item) => [keyOf(item), item])).values()],
    (item) =>
      readReport(item).pipe(
        Effect.catch(skipUnreadItem(source, item)),
        Effect.map(Option.map((report): ReadItem => ({ item: keyOf(item), report }))),
      ),
    { concurrency: 1 },
  ).pipe(Effect.map(Arr.getSomes));

const pollItems = <Cursor, R>(
  source: TriggerSourceId,
  state: Ref.Ref<ProviderPollState<Cursor>>,
  items: ReadonlyArray<WorkItemRef>,
  readReport: ItemReportRead<R>,
) =>
  pendingAfter(source, state, () =>
    Effect.flatMap(readItemReports(source, items, readReport), (reads) =>
      Ref.updateAndGet(state, (latest) =>
        stateAfterRead(
          latest.reported,
          {
            cursors: latest.cursors,
            events: reads.flatMap(({ report }) => report.events),
            conditions: reads.map((read) => itemConditions(latest.reported, read)),
          },
          false,
        ),
      ),
    ),
  );

interface PollCadence<Cursor, R, RI> {
  readonly source: TriggerSourceId;
  readonly state: Ref.Ref<ProviderPollState<Cursor>>;
  readonly firstRead: Ref.Ref<boolean>;
  readonly nextPollAt: Ref.Ref<Option.Option<number>>;
  readonly requested: Queue.Queue<WorkItemRef>;
  readonly read: (
    checkpoint: ProviderPollCheckpoint<Cursor>,
  ) => Effect.Effect<ProviderPollRead<Cursor>, IssueTrackerError, R>;
  readonly readReport: ItemReportRead<RI>;
}

// The stream asks for more reports only after it admitted the last ones, so the interval runs from
// the end of a poll's admission. Item reads between polls do not move it.
const pollWhenDue = <Cursor, R, RI>(cadence: PollCadence<Cursor, R, RI>) =>
  Effect.gen(function* () {
    const { source, state, firstRead, nextPollAt, requested, read, readReport } = cadence;
    const now = yield* Clock.currentTimeMillis;
    const pollAt = Option.getOrElse(yield* Ref.get(nextPollAt), () => now + pollIntervalMillis);
    yield* Ref.set(nextPollAt, Option.some(pollAt));
    const items =
      pollAt <= now
        ? Option.none()
        : yield* Queue.takeAll(requested).pipe(Effect.timeoutOption(Duration.millis(pollAt - now)));
    if (Option.isSome(items)) return yield* pollItems(source, state, items.value, readReport);
    yield* Ref.set(nextPollAt, Option.none());
    return yield* poll(source, state, firstRead, read);
  });

// The stream pulls a report only after Trigger observation has finished the one before it, so an
// interrupt emits again from the report that was in admission, and never from an earlier one.
const admitInOrder = <Cursor>(
  state: Ref.Ref<ProviderPollState<Cursor>>,
  reports: ReadonlyArray<ConditionState | TriggerEvent>,
) => {
  const setAdmitted = (admitted: number) => Ref.update(state, (current) => ({ ...current, admitted }));
  return Stream.fromIterable(reports.entries(), { chunkSize: 1 }).pipe(
    Stream.mapEffect(([admitted, report]) => Effect.as(setAdmitted(admitted), report)),
    Stream.concat(Stream.drain(Stream.fromEffect(setAdmitted(reports.length)))),
  );
};

const withFilters = (reported: ReportedStates, item: WorkItemKey, filters: ConditionState["filters"]) => {
  const state = reported.get(item);
  return state === undefined ? reported : new Map(reported).set(item, { ...state, filters });
};

export const providerPollingStream = <Cursor>(source: TriggerSourceId) => {
  const state = Ref.makeUnsafe<ProviderPollState<Cursor>>({
    cursors: new Map(),
    reported: new Map(),
    pending: [],
    admitted: 0,
  });
  const requests = Ref.makeUnsafe<Queue.Queue<WorkItemRef> | null>(null);
  const observe = <R, RI>(
    read: (
      checkpoint: ProviderPollCheckpoint<Cursor>,
    ) => Effect.Effect<ProviderPollRead<Cursor>, IssueTrackerError, R>,
    readReport: ItemReportRead<RI>,
  ) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const firstRead = yield* Ref.make(true);
        const nextPollAt = yield* Ref.make<Option.Option<number>>(Option.some(0));
        const requested = yield* Queue.unbounded<WorkItemRef>();
        yield* Ref.set(requests, requested);
        return Stream.fromEffectRepeat(
          pollWhenDue({ source, state, firstRead, nextPollAt, requested, read, readReport }),
        ).pipe(
          Stream.flatMap((reports) => admitInOrder(state, reports)),
          Stream.ensuring(Ref.update(requests, (current) => (current === requested ? null : current))),
        );
      }),
    );
  const readNow = (item: WorkItemRef) =>
    Effect.flatMap(Ref.get(requests), (requested) =>
      requested === null ? Effect.void : Effect.asVoid(Queue.offer(requested, item)),
    );
  // Trigger observation takes the filters of a read of one item, so the next poll reports the item
  // whenever its filters differ from that read, not from the poll before it.
  const refreshFilters = (item: WorkItemKey, filters: ConditionState["filters"]) =>
    Ref.update(state, (current) => ({ ...current, reported: withFilters(current.reported, item, filters) }));
  const startOver = (item: WorkItemKey) =>
    Ref.update(state, (current) => ({
      ...current,
      reported: new Map([...current.reported].filter(([reported]) => reported !== item)),
    }));
  return { observe, readNow, refreshFilters, startOver };
};
