import {
  Cause,
  Priority,
  RunPlanWorkContextProse,
  RunSubject,
  WorkflowAvailability,
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
  WorkflowParameterValue,
  type WorkItemKey,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Struct from "effect/Struct";

import { StackSelection } from "../stack-selection";
import type { SystemOptions } from "./workflow-options";

export const TriggerSourceId = Schema.Literals(["github", "linear", "granola", "slack", "clock"]);
export type TriggerSourceId = typeof TriggerSourceId.Type;

export const TriggerSubscription = Schema.Struct({
  workflow: WorkflowId,
  trigger: WorkflowNodeId,
  operation: WorkflowNodeId,
  entry: WorkflowCatalogKey,
  parameters: Schema.Array(WorkflowParameterValue),
  filters: Schema.Array(WorkflowCatalogKey).pipe(
    Schema.withConstructorDefault(Effect.succeed([])),
    Schema.withDecodingDefaultKey(Effect.succeed([])),
  ),
  workspaces: Schema.Array(WorkspaceId),
  catchUp: Schema.NullOr(Schema.Struct({ since: Schema.Natural })),
});
export type TriggerSubscription = typeof TriggerSubscription.Type;

export const TriggerEventPayload = Schema.TaggedUnion({
  GranolaNote: {
    title: Schema.String,
    attendees: Schema.Array(Schema.String),
    calendarEvent: Schema.String,
    summary: Schema.String,
    transcript: Schema.String,
  },
  GranolaNoteRejected: { reason: Schema.String },
  NoLongerMatches: { reason: Schema.String },
});
export type TriggerEventPayload = typeof TriggerEventPayload.Type;

export const TriggerEvent = Schema.Struct({
  key: WorkItemRef,
  revision: Schema.String,
  cause: Cause,
  atMillis: Schema.Natural,
  entry: WorkflowCatalogKey,
  workspace: Schema.NullOr(WorkspaceId),
  priority: Schema.optional(Priority),
  target: Schema.optional(
    Schema.Struct({
      workflow: WorkflowId,
      trigger: WorkflowNodeId,
    }),
  ),
  parameters: Schema.optional(Schema.Array(WorkflowParameterValue)),
  passes: Schema.optional(Schema.Array(WorkflowCatalogKey)),
  failureReasons: Schema.optional(
    Schema.Array(Schema.Struct({ filter: WorkflowCatalogKey, reason: Schema.String })),
  ),
  subject: Schema.optional(RunSubject),
  workContext: Schema.optional(RunPlanWorkContextProse),
  payload: Schema.optional(TriggerEventPayload),
  pullRequest: Schema.optional(
    Schema.Struct({
      author: Schema.String,
      headRef: Schema.String,
      closingIssueNumbers: Schema.Array(Schema.Int),
    }),
  ),
  assignees: Schema.optional(Schema.Array(Schema.String)),
  stackSelection: Schema.optionalKey(StackSelection),
});
export type TriggerEvent = typeof TriggerEvent.Type;

export const TriggerEventPayloadWithoutProse = Schema.TaggedUnion({
  GranolaNote: {},
  GranolaNoteRejected: { reason: Schema.String },
  NoLongerMatches: { reason: Schema.String },
});

export const TriggerEventWithoutProse = TriggerEvent.mapFields(Struct.omit(["workContext"])).mapFields(
  Struct.assign({ payload: Schema.optional(TriggerEventPayloadWithoutProse) }),
);
export type TriggerEventWithoutProse = typeof TriggerEventWithoutProse.Type;

export const ConditionState = Schema.TaggedStruct("ConditionState", {
  key: WorkItemRef,
  workspace: Schema.NullOr(WorkspaceId),
  conditions: Schema.Array(
    Schema.Struct({
      entry: WorkflowCatalogKey,
      parameters: Schema.Array(WorkflowParameterValue),
      revision: Schema.String,
      cause: Cause,
      atMillis: Schema.Natural,
    }),
  ),
  filters: Schema.Array(
    Schema.Struct({
      filter: WorkflowCatalogKey,
      holds: Schema.Boolean,
      reason: Schema.NullOr(Schema.String),
    }),
  ),
  priority: Schema.optional(Priority),
  subject: Schema.optional(RunSubject),
  assignees: Schema.Array(Schema.String),
  pullRequest: TriggerEvent.fields.pullRequest,
  stackSelection: TriggerEvent.fields.stackSelection,
});
export type ConditionState = typeof ConditionState.Type;

export const isConditionState = (report: ConditionState | TriggerEvent): report is ConditionState =>
  Predicate.isTagged(report, "ConditionState");

export const filterResultsOf = (filters: ConditionState["filters"]) => ({
  passes: filters.flatMap(({ filter, holds }) => (holds ? [filter] : [])),
  failureReasons: filters.flatMap(({ filter, holds, reason }) =>
    holds || reason === null ? [] : [{ filter, reason }],
  ),
});

export interface SweepCandidate {
  readonly key: WorkItemRef;
  readonly workspace: WorkspaceId | null;
  readonly subject?: RunSubject | undefined;
  readonly lastTouchedAtMillis: number;
  readonly loadWorkContext?: Effect.Effect<RunPlanWorkContextProse | undefined, SourceFailure>;
  readonly pullRequest?: TriggerEvent["pullRequest"];
  readonly assignees?: TriggerEvent["assignees"];
}

export interface TriggerReadPort {
  readonly sweep: (
    subscription: TriggerSubscription,
    tickInstant: number,
  ) => Effect.Effect<ReadonlyArray<SweepCandidate>, SourceFailure>;
  readonly canPassAssigneeGate: (
    item: Pick<TriggerEvent, "key" | "workspace" | "pullRequest">,
  ) => Effect.Effect<boolean>;
}

export type TriggerHealthReport = (message: string | null) => Effect.Effect<void>;

export const healthMessageOf = (failures: ReadonlyArray<string>) =>
  failures.length === 0 ? null : failures.join("; ");

export class SourceFailure extends Schema.TaggedError<SourceFailure, { readonly brand: unique symbol }>()(
  "SourceFailure",
  {
    source: TriggerSourceId,
    reason: Schema.Literals(["auth", "unavailable", "rate-limited", "decode", "connection-not-ready"]),
    retryAfterMillis: Schema.NullOr(Schema.Natural),
    message: Schema.String,
  },
) {}

export interface TriggerEntry extends WorkflowCatalogEntry {
  readonly triggerKind: "condition" | "occurrence";
}

export interface TriggerSource<Report extends ConditionState | TriggerEvent = ConditionState | TriggerEvent> {
  readonly id: TriggerSourceId;
  readonly entries: ReadonlyArray<TriggerEntry>;
  readonly filters?: ReadonlyArray<WorkflowCatalogEntry>;
  readonly availability: (entry: WorkflowCatalogKey) => Effect.Effect<WorkflowAvailability>;
  readonly options?: ReadonlyArray<SystemOptions>;
  readonly observe: (
    subscriptions: ReadonlyArray<TriggerSubscription>,
    readPort?: TriggerReadPort,
    reportHealth?: TriggerHealthReport,
  ) => Stream.Stream<Report, SourceFailure>;
  readonly acknowledge?: (
    event: TriggerEvent,
    subscriptions: ReadonlyArray<TriggerSubscription>,
  ) => Effect.Effect<void>;
  readonly readItem?: (
    event: TriggerEvent,
    subscription: TriggerSubscription,
  ) => Effect.Effect<ItemRead, SourceFailure>;
  readonly stillHolds?: (
    event: TriggerEvent,
    subscription: TriggerSubscription,
  ) => Effect.Effect<boolean, SourceFailure>;
  readonly startOver?: (item: WorkItemKey) => Effect.Effect<void>;
  readonly readNow?: (item: WorkItemRef) => Effect.Effect<void>;
}

export type ItemRead = Data.TaggedEnum<{
  Current: {
    readonly filters: ConditionState["filters"];
    readonly workContext: RunPlanWorkContextProse;
    readonly stackSelection?: StackSelection;
  };
  Ended: { readonly reason: string };
}>;
export const ItemRead = Data.taggedEnum<ItemRead>();

export type Recheck = Data.TaggedEnum<{
  Matches: {
    readonly workContext: RunPlanWorkContextProse | undefined;
    readonly stackSelection: StackSelection | undefined;
  };
  Ended: { readonly reason: string };
  Waiting: { readonly reason: string };
}>;
export const Recheck = Data.taggedEnum<Recheck>();

export const ownsEntry = (source: TriggerSource, entry: WorkflowCatalogKey) =>
  source.entries.some(({ key }) => key === entry);

export const startOverSources = (sources: ReadonlyArray<TriggerSource>, item: WorkItemKey) =>
  Effect.forEach(sources, (source) => source.startOver?.(item) ?? Effect.void, {
    concurrency: 1,
    discard: true,
  });

export const readSourcesNow = (sources: ReadonlyArray<TriggerSource>, item: WorkItemRef) =>
  Effect.forEach(sources, (source) => source.readNow?.(item) ?? Effect.void, {
    concurrency: 1,
    discard: true,
  });

export const combineTriggerSources = (sources: ReadonlyArray<TriggerSource>) =>
  [...Map.groupBy(sources, ({ id }) => id)].map(
    ([id, grouped]) =>
      ({
        id,
        entries: grouped.flatMap(({ entries }) => entries),
        filters: grouped.flatMap(({ filters = [] }) => filters),
        availability: (entry) =>
          grouped.find((source) => ownsEntry(source, entry))?.availability(entry) ??
          Effect.succeed(WorkflowAvailability.cases.Unavailable.make({ reason: `Unknown ${entry} entry` })),
        options: grouped.flatMap(({ options = [] }) => options),
        observe: (subscriptions, readPort, reportHealth) => {
          const members = grouped
            .map((source) => ({
              source,
              subscriptions: subscriptions.filter(({ entry }) => ownsEntry(source, entry)),
            }))
            .filter(({ subscriptions: selected }) => selected.length > 0);
          const messages = Ref.makeUnsafe(members.map((): string | null => null));
          const reportFor =
            (member: number): TriggerHealthReport =>
            (message) =>
              Ref.updateAndGet(messages, (current) => current.with(member, message)).pipe(
                Effect.flatMap(
                  (current) =>
                    reportHealth?.(healthMessageOf(current.filter((entry) => entry !== null))) ?? Effect.void,
                ),
              );
          const streams = members.map(({ source, subscriptions: selected }, member) =>
            source.observe(selected, readPort, reportFor(member)),
          );
          return streams.length === 0 ? Stream.empty : Stream.mergeAll(streams, { concurrency: "unbounded" });
        },
        acknowledge: (event, subscriptions) =>
          grouped.find((source) => ownsEntry(source, event.entry))?.acknowledge?.(event, subscriptions) ??
          Effect.void,
        readItem: grouped.some(({ readItem }) => readItem !== undefined)
          ? (event, subscription) =>
              grouped.find((source) => ownsEntry(source, event.entry))?.readItem?.(event, subscription) ??
              Effect.fail(
                new SourceFailure({
                  source: id,
                  reason: "unavailable",
                  retryAfterMillis: null,
                  message: `${event.entry} has no read of one item`,
                }),
              )
          : undefined,
        stillHolds: (event, subscription) =>
          grouped.find((source) => ownsEntry(source, event.entry))?.stillHolds?.(event, subscription) ??
          Effect.succeed(false),
        startOver: (item) => startOverSources(grouped, item),
        readNow: (item) => readSourcesNow(grouped, item),
      }) satisfies TriggerSource,
  );

export class TriggerSources extends Context.Service<TriggerSources, ReadonlyArray<TriggerSource>>()(
  "@cogwork/engine/triggers/trigger-source/TriggerSources",
) {}
