import { keyOf, type WorkItemKey, type WorkItemRef, type WorkspaceId } from "@cogwork/contracts";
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

import type { IssueTrackerError } from "./issue-tracker";
import { providerPollInterval, sourceFailure } from "./provider-trigger-source";
import {
  type ConditionState,
  isConditionState,
  type TriggerEvent,
  type TriggerSourceId,
} from "./trigger-source";

const pollIntervalMillis = Duration.toMillis(providerPollInterval);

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
