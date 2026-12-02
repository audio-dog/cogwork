import {
  keyOf,
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  type WorkflowOption,
  type WorkflowParameterValue,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import type { IssueTrackerError, TrackerItem } from "./issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "./projector";
import {
  Recheck,
  SourceFailure,
  type SourceReport,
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

export const passedFilters = <Item>(filters: ReadonlyArray<ItemFilter<Item>>, item: Item) =>
  filters.flatMap(({ entry, holds }) => (holds(item) ? [entry.key] : []));

const failureReasonOf =
  <Item>(item: Item) =>
  ({ entry, failureReason }: ItemFilter<Item>) => {
    const reason = failureReason(item);
    return reason === undefined ? [] : [{ filter: entry.key, reason }];
  };

export const filterFailureReasons = <Item>(filters: ReadonlyArray<ItemFilter<Item>>, item: Item) =>
  filters.filter(({ holds }) => !holds(item)).flatMap(failureReasonOf(item));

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
  Report extends SourceReport,
> extends ProviderPollCheckpoint<Cursor> {
  readonly events: ReadonlyArray<Report>;
}

interface ProviderPollState<Cursor, Report extends SourceReport> extends ProviderPollCheckpoint<Cursor> {
  readonly pending: ReadonlyArray<Report>;
}

const batchSize = 50;

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));
const jsonText = (value: TriggerEvent["target"] | TriggerEvent["parameters"] | null) =>
  Option.getOrThrow(encodeJson(value));

const eventIdentity = (event: TriggerEvent) =>
  `${keyOf(event.key)}:${event.entry}:${event.workspace}:${event.revision}:${jsonText(event.target ?? null)}:${jsonText(event.parameters ?? [])}`;

const reportIdentity = (report: SourceReport) =>
  Predicate.isTagged(report, "ConditionState")
    ? `condition-state:${keyOf(report.key)}`
    : eventIdentity(report);

const reportOrder = (report: SourceReport) =>
  Predicate.isTagged(report, "ConditionState") ? 0 : report.atMillis;

const uniqueReports = <Report extends SourceReport>(reports: ReadonlyArray<Report>) =>
  [...new Map(reports.map((report) => [reportIdentity(report), report])).values()].sort(
    (left, right) => reportOrder(left) - reportOrder(right),
  );

const poll = <Cursor, Report extends SourceReport, R>(
  source: TriggerSourceId,
  state: Ref.Ref<ProviderPollState<Cursor, Report>>,
  delivered: Ref.Ref<number>,
  read: (
    checkpoint: ProviderPollCheckpoint<Cursor>,
  ) => Effect.Effect<ProviderPollRead<Cursor, Report>, IssueTrackerError, R>,
) => {
  const refill = (checkpoint: ProviderPollCheckpoint<Cursor>) =>
    read(checkpoint).pipe(
      Effect.map(({ events, cursors }) => ({ cursors, pending: uniqueReports(events) })),
      Effect.tap((next) => Ref.set(state, next)),
    );
  return Ref.getAndSet(delivered, 0).pipe(
    Effect.flatMap((consumed) =>
      Ref.updateAndGet(state, (current) => ({ ...current, pending: current.pending.slice(consumed) })),
    ),
    Effect.filterOrElse((current) => current.pending.length > 0, refill),
    Effect.map(({ pending }) => pending.slice(0, batchSize)),
    Effect.tap((emitted) => Ref.set(delivered, emitted.length)),
    Effect.mapError((error) => sourceFailure(source, error)),
  );
};

// A batch leaves `pending` only when the stream pulls again, so a restart that interrupts admission
// emits the rest of the batch again rather than losing it behind an advanced cursor.
export const providerPollingStream = <Cursor, Report extends SourceReport = TriggerEvent>(
  source: TriggerSourceId,
) => {
  const state = Ref.makeUnsafe<ProviderPollState<Cursor, Report>>({ cursors: new Map(), pending: [] });
  return <R>(
    read: (
      checkpoint: ProviderPollCheckpoint<Cursor>,
    ) => Effect.Effect<ProviderPollRead<Cursor, Report>, IssueTrackerError, R>,
  ) =>
    Stream.unwrap(
      Effect.map(Ref.make(0), (delivered) =>
        Stream.fromEffect(poll(source, state, delivered, read)).pipe(
          Stream.repeat(Schedule.spaced(providerPollInterval)),
          Stream.flattenIterable,
        ),
      ),
    );
};
