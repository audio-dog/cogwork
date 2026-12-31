import {
  isTrackerItem,
  keyOf,
  type WorkItemKey,
  type WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as FiberMap from "effect/FiberMap";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import type { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "../projector";
import { providerPollInterval } from "./provider-trigger-source";
import {
  type ConditionState,
  healthMessageOf,
  isConditionState,
  type TriggerEvent,
  type TriggerHealthReport,
  type TriggerSourceId,
} from "./trigger-source";

type ReportedStates = ReadonlyMap<WorkItemKey, ConditionState>;
type Report = ConditionState | TriggerEvent;

export interface WorkspaceConditions {
  readonly states: ReadonlyArray<ConditionState>;
  readonly unread: ReadonlySet<WorkItemKey> | "every item";
}

export interface WorkspaceRead<Cursor> {
  readonly events: ReadonlyArray<TriggerEvent>;
  readonly conditions: WorkspaceConditions;
  readonly cursor: Cursor;
  readonly failures: ReadonlyArray<string>;
}

interface ProviderPollState<Cursor> {
  readonly cursor: Cursor | undefined;
  readonly reported: ReportedStates;
  readonly toSendAgain: ReadonlySet<WorkItemKey>;
  readonly pending: ReadonlyArray<Report>;
  readonly admitted: number;
}

type SentStates = Pick<ProviderPollState<unknown>, "reported" | "toSendAgain">;

const changedStates = ({ reported, toSendAgain }: SentStates, read: WorkspaceConditions) => {
  const current = new Map(read.states.map((state) => [keyOf(state.key), state] as const));
  const isEnded = (item: WorkItemKey) =>
    !current.has(item) && read.unread !== "every item" && !read.unread.has(item);
  const ended = [...reported].flatMap(([item, state]) =>
    isEnded(item) ? [{ ...state, conditions: [] }] : [],
  );
  const changed = [...current].flatMap(([item, state]) =>
    toSendAgain.has(item) || !Equal.equals(reported.get(item), state) ? [state] : [],
  );
  return [...changed, ...ended];
};

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));
const jsonText = (value: TriggerEvent["target"] | TriggerEvent["parameters"] | null) =>
  Option.getOrThrow(encodeJson(value));

const eventIdentity = (event: TriggerEvent) =>
  `${keyOf(event.key)}:${event.entry}:${event.workspace}:${event.revision}:${jsonText(event.target ?? null)}:${jsonText(event.parameters ?? [])}`;

const reportIdentity = (report: Report) =>
  isConditionState(report) ? `condition-state:${keyOf(report.key)}` : eventIdentity(report);

const reportOrder = (report: Report) => (isConditionState(report) ? 0 : report.atMillis);

const uniqueReports = (reports: ReadonlyArray<Report>) =>
  [...new Map(reports.map((report) => [reportIdentity(report), report])).values()].sort(
    (left, right) => reportOrder(left) - reportOrder(right),
  );

const stateAfterRead = <Cursor>(
  previous: SentStates,
  { events, conditions, cursor }: Omit<WorkspaceRead<Cursor | undefined>, "failures">,
): ProviderPollState<Cursor> => {
  const changed = changedStates(previous, conditions);
  const sent = new Set(changed.map(({ key }) => keyOf(key)));
  const updated = new Map([
    ...previous.reported,
    ...changed.map((state) => [keyOf(state.key), state] as const),
  ]);
  return {
    cursor,
    reported: new Map([...updated].filter(([, state]) => state.conditions.length > 0)),
    toSendAgain: new Set([...previous.toSendAgain].filter((item) => !sent.has(item))),
    pending: uniqueReports([...changed, ...events]),
    admitted: 0,
  };
};

const pendingAfter = <Cursor, R>(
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
  );

interface ItemReport {
  readonly states: ReadonlyArray<ConditionState>;
  readonly events: ReadonlyArray<TriggerEvent>;
}

export const itemReportOf = (
  observed: ReadonlyArray<{
    readonly state: ConditionState;
    readonly events: ReadonlyArray<TriggerEvent>;
  }>,
) =>
  Option.some<ItemReport>({
    states: observed.map(({ state }) => state),
    events: observed.flatMap(({ events }) => events),
  });

type ItemReportRead<R> = (
  item: WorkItemRef,
) => Effect.Effect<Option.Option<ItemReport>, IssueTrackerError, R>;

interface ReadItem {
  readonly item: WorkItemKey;
  readonly report: ItemReport;
}

const itemConditions = (reported: ReportedStates, reads: ReadonlyArray<ReadItem>): WorkspaceConditions => {
  const readItems = new Set(reads.map(({ item }) => item));
  return {
    states: reads.flatMap(({ report }) => report.states.filter(({ conditions }) => conditions.length > 0)),
    unread: new Set([...reported.keys()].filter((key) => !readItems.has(key))),
  };
};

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

interface PollCadence<Cursor, R, RI> {
  readonly source: TriggerSourceId;
  readonly state: Ref.Ref<ProviderPollState<Cursor>>;
  readonly firstRead: Ref.Ref<boolean>;
  readonly nextPollAt: Ref.Ref<Option.Option<number>>;
  readonly requested: Queue.Queue<WorkItemRef>;
  readonly read: (cursor: Cursor | undefined) => Effect.Effect<WorkspaceRead<Cursor>, IssueTrackerError, R>;
  readonly readReport: ItemReportRead<RI>;
  readonly report: (message: string | null) => Effect.Effect<void>;
}

const sendingEveryStateAgain = ({ reported }: SentStates): SentStates => ({
  reported,
  toSendAgain: new Set(reported.keys()),
});

const poll = <Cursor, R, RI>({ state, firstRead, read, report }: PollCadence<Cursor, R, RI>) =>
  pendingAfter(state, (current) =>
    Effect.zip(read(current.cursor), Ref.getAndSet(firstRead, false)).pipe(
      Effect.tap(([polled]) => report(healthMessageOf(polled.failures))),
      Effect.flatMap(([polled, isFirstRead]) =>
        Ref.updateAndGet(state, (atWrite) =>
          stateAfterRead(isFirstRead ? sendingEveryStateAgain(atWrite) : atWrite, polled),
        ),
      ),
    ),
  );

const pollItems = <Cursor, R, RI>(
  { source, state, readReport }: PollCadence<Cursor, R, RI>,
  items: ReadonlyArray<WorkItemRef>,
) =>
  pendingAfter(state, () =>
    Effect.flatMap(readItemReports(source, items, readReport), (reads) =>
      Ref.updateAndGet(state, (latest) =>
        stateAfterRead(latest, {
          cursor: latest.cursor,
          events: reads.flatMap(({ report }) => report.events),
          conditions: itemConditions(latest.reported, reads),
        }),
      ),
    ),
  );

const pollAfterRetry = <Cursor, R, RI>(
  { nextPollAt }: PollCadence<Cursor, R, RI>,
  { retryAfterMillis }: IssueTrackerError,
) =>
  retryAfterMillis === undefined
    ? Effect.void
    : Effect.flatMap(Clock.currentTimeMillis, (now) =>
        Ref.set(
          nextPollAt,
          Option.some(now + Math.max(retryAfterMillis, Duration.toMillis(providerPollInterval))),
        ),
      );

const pollWhenDue = <Cursor, R, RI>(cadence: PollCadence<Cursor, R, RI>) =>
  Effect.gen(function* () {
    const { nextPollAt, requested } = cadence;
    const now = yield* Clock.currentTimeMillis;
    const pollAt = Option.getOrElse(
      yield* Ref.get(nextPollAt),
      () => now + Duration.toMillis(providerPollInterval),
    );
    yield* Ref.set(nextPollAt, Option.some(pollAt));
    const items =
      pollAt <= now
        ? Option.none()
        : yield* Queue.takeAll(requested).pipe(Effect.timeoutOption(Duration.millis(pollAt - now)));
    if (Option.isSome(items)) return yield* pollItems(cadence, items.value);
    yield* Ref.set(nextPollAt, Option.none());
    return yield* poll(cadence);
  });

interface WorkspaceReports<Cursor> {
  readonly state: Ref.Ref<ProviderPollState<Cursor>>;
  readonly reports: ReadonlyArray<Report>;
  readonly admitted: Deferred.Deferred<void>;
}

const admitInOrder = <Cursor>({ state, reports, admitted }: WorkspaceReports<Cursor>) => {
  const setAdmitted = (count: number) => Ref.update(state, (current) => ({ ...current, admitted: count }));
  const admitAll = (count: number) =>
    Effect.andThen(setAdmitted(count), Deferred.succeed(admitted, undefined));
  return Stream.fromIterable(reports.entries(), { chunkSize: 1 }).pipe(
    Stream.mapEffect(([count, report]) => Effect.as(setAdmitted(count), report)),
    Stream.concat(Stream.drain(Stream.fromEffect(admitAll(reports.length)))),
  );
};

const withFilters = (reported: ReportedStates, item: WorkItemKey, filters: ConditionState["filters"]) => {
  const state = reported.get(item);
  return state === undefined ? reported : new Map(reported).set(item, { ...state, filters });
};

const withMessage = (
  messages: ReadonlyMap<WorkspaceId, string>,
  workspace: WorkspaceId,
  message: string | null,
) =>
  message === null
    ? new Map([...messages].filter(([failed]) => failed !== workspace))
    : new Map(messages).set(workspace, message);

const workspaceReadFailure = (workspace: WorkspaceId, error: IssueTrackerError) =>
  `${error.message} (workspace ${workspace})`;

type PollStates<Cursor> = ReadonlyMap<WorkspaceId, Ref.Ref<ProviderPollState<Cursor>>>;

const withPollState = <Cursor>(current: PollStates<Cursor>, workspace: WorkspaceId) => {
  const state =
    current.get(workspace) ??
    Ref.makeUnsafe<ProviderPollState<Cursor>>({
      cursor: undefined,
      reported: new Map(),
      toSendAgain: new Set(),
      pending: [],
      admitted: 0,
    });
  return [state, new Map(current).set(workspace, state)] as const;
};

const offerTo = (requested: Queue.Queue<WorkItemRef> | undefined, item: WorkItemRef) =>
  requested === undefined ? Effect.void : Effect.asVoid(Queue.offer(requested, item));

interface ProviderObservation<Cursor, R, RI> {
  readonly workspaces: Effect.Effect<ReadonlyArray<RegisteredWorkspace>>;
  readonly read: (
    workspace: RegisteredWorkspace,
    cursor: Cursor | undefined,
  ) => Effect.Effect<WorkspaceRead<Cursor>, IssueTrackerError, R>;
  readonly readReport: ItemReportRead<RI>;
  readonly reportHealth: TriggerHealthReport | undefined;
}

export const providerPollingStream = <Cursor>(source: TriggerSourceId) => {
  const states = Ref.makeUnsafe<PollStates<Cursor>>(new Map());
  const requests = Ref.makeUnsafe<ReadonlyMap<WorkspaceId, Queue.Queue<WorkItemRef>>>(new Map());

  const stateOf = (workspace: WorkspaceId) =>
    Ref.modify(states, (current) => withPollState(current, workspace));

  const updateStates = (update: (state: ProviderPollState<Cursor>) => ProviderPollState<Cursor>) =>
    Effect.flatMap(Ref.get(states), (current) =>
      Effect.forEach(current.values(), (state) => Ref.update(state, update), {
        concurrency: 1,
        discard: true,
      }),
    );

  const withoutRequests = (workspace: WorkspaceId, requested: Queue.Queue<WorkItemRef>) =>
    Ref.update(requests, (current) =>
      current.get(workspace) === requested
        ? new Map([...current].filter(([polled]) => polled !== workspace))
        : current,
    );

  const observe = <R, RI>(observation: ProviderObservation<Cursor, R, RI>) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const { workspaces, read, readReport, reportHealth } = observation;
        const ready = yield* Queue.unbounded<WorkspaceReports<Cursor>>();
        const polls = yield* FiberMap.make<WorkspaceId>();
        const messages = yield* Ref.make<ReadonlyMap<WorkspaceId, string>>(new Map());

        const report = (workspace: WorkspaceId) => (message: string | null) =>
          Ref.updateAndGet(messages, (current) => withMessage(current, workspace, message)).pipe(
            Effect.flatMap(
              (current) => reportHealth?.(healthMessageOf([...current.values()])) ?? Effect.void,
            ),
          );

        const readIfRegistered = (
          workspace: WorkspaceId,
          registered: RegisteredWorkspace | undefined,
          cursor: Cursor | undefined,
        ) =>
          registered === undefined
            ? Effect.andThen(report(workspace)(null), Effect.interrupt)
            : read(registered, cursor);

        const readRegistered = (workspace: WorkspaceId) => (cursor: Cursor | undefined) =>
          Effect.flatMap(workspaces, (listed) =>
            readIfRegistered(
              workspace,
              listed.find(({ config }) => config.id === workspace),
              cursor,
            ),
          );

        const crashed = (workspace: WorkspaceId, cause: Cause.Cause<unknown>) =>
          Effect.logError("provider Workspace poll crashed", { source, workspace, cause }).pipe(
            Effect.andThen(
              report(workspace)(
                `the poll stopped on a defect and starts again within one poll interval (workspace ${workspace})`,
              ),
            ),
          );

        const admitReports =
          (state: Ref.Ref<ProviderPollState<Cursor>>) => (reports: ReadonlyArray<Report>) =>
            reports.length === 0
              ? Effect.void
              : Effect.flatMap(Deferred.make<void>(), (admitted) =>
                  Effect.andThen(Queue.offer(ready, { state, reports, admitted }), Deferred.await(admitted)),
                );

        const pollWorkspace = Effect.fn("ProviderPollingStream.pollWorkspace")(function* (
          workspace: WorkspaceId,
        ) {
          const requested = yield* Queue.unbounded<WorkItemRef>();
          yield* Ref.update(requests, (current) => new Map(current).set(workspace, requested));
          const cadence: PollCadence<Cursor, R, RI> = {
            source,
            state: yield* stateOf(workspace),
            firstRead: yield* Ref.make(true),
            nextPollAt: yield* Ref.make<Option.Option<number>>(Option.some(0)),
            requested,
            read: readRegistered(workspace),
            readReport,
            report: report(workspace),
          };
          return yield* pollWhenDue(cadence).pipe(
            Effect.matchEffect({
              onFailure: (error) =>
                Effect.andThen(
                  pollAfterRetry(cadence, error),
                  cadence.report(workspaceReadFailure(workspace, error)),
                ),
              onSuccess: admitReports(cadence.state),
            }),
            Effect.forever,
            Effect.onError((cause) =>
              Cause.hasInterruptsOnly(cause) ? Effect.void : crashed(workspace, cause),
            ),
            Effect.ensuring(withoutRequests(workspace, requested)),
          );
        });

        yield* Effect.flatMap(workspaces, (listed) =>
          Effect.forEach(
            listed,
            ({ config }) => FiberMap.run(polls, config.id, pollWorkspace(config.id), { onlyIfMissing: true }),
            { concurrency: 1, discard: true },
          ),
        ).pipe(
          Effect.catchCause((cause) =>
            Effect.logError("provider Workspace registry read crashed", { source, cause }),
          ),
          Effect.repeat(Schedule.spaced(providerPollInterval)),
          Effect.forkScoped({ startImmediately: true }),
        );
        return Stream.fromQueue(ready).pipe(Stream.flatMap(admitInOrder));
      }),
    );

  const readNow = (item: WorkItemRef) =>
    Effect.flatMap(Ref.get(requests), (current) =>
      offerTo(isTrackerItem(item) ? current.get(item.workspace) : undefined, item),
    );
  const refreshFilters = (item: WorkItemKey, filters: ConditionState["filters"]) =>
    updateStates((current) => ({ ...current, reported: withFilters(current.reported, item, filters) }));
  const startOver = (item: WorkItemKey) =>
    updateStates((current) => ({
      ...current,
      reported: new Map([...current.reported].filter(([reported]) => reported !== item)),
    }));
  return { observe, readNow, refreshFilters, startOver };
};
