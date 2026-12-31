import {
  Cause,
  ParkReason,
  WorkflowAvailability,
  WorkflowCatalogKey,
  type WorkflowTemplate,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Stream from "effect/Stream";

import type { ConnectionStoreService } from "../connections/connection";
import type { CoordinationService } from "../coordination";
import { providerSubject } from "../triggers/provider-trigger-source";
import {
  SourceFailure,
  type TriggerEntry,
  type TriggerEvent,
  TriggerEventPayload,
  type TriggerSource,
  type TriggerSubscription,
} from "../triggers/trigger-source";
import type { WorkflowCatalogContribution } from "../workflow-catalog";
import {
  adapterFailure,
  type GranolaNoteSnapshot,
  type GranolaSourceAdapters,
} from "./granola-source-adapters";

const generatedKey = WorkflowCatalogKey.make("granola.note-generated");
const editedKey = WorkflowCatalogKey.make("granola.note-edited");

const entry = (key: typeof generatedKey, name: string) =>
  ({
    key,
    name,
    kind: "trigger",
    triggerKind: "occurrence",
    system: "granola",
    connection: "granola",
    requires: [],
    parameters: [],
    itemKind: "granola-note",
    actsOn: [],
    requiresWorkspace: false,
    workspaceSource: null,
    permissionProfile: "read-only",
    agentInputs: [],
    emits: [],
  }) satisfies TriggerEntry;

export const granolaEntries = [
  entry(generatedKey, "Note generated"),
  entry(editedKey, "Note edited"),
] satisfies ReadonlyArray<TriggerEntry>;

export const granolaWorkflowCatalogContribution: WorkflowCatalogContribution = {
  entries: granolaEntries,
  templates: [] satisfies ReadonlyArray<WorkflowTemplate>,
};

const connectionFailure = (message: string) =>
  new SourceFailure({
    source: "granola",
    reason: "connection-not-ready",
    retryAfterMillis: null,
    message,
  });

const contentRequirements: ReadonlyArray<{
  readonly missing: (note: GranolaNoteSnapshot) => boolean;
  readonly reason: string;
}> = [
  { missing: (note) => !note.summary, reason: "Granola note has no summary" },
  { missing: (note) => !note.transcript, reason: "Granola note has no transcript" },
];

const rejectedReason = (note: GranolaNoteSnapshot) =>
  contentRequirements.find(({ missing }) => missing(note))?.reason ?? null;

const payloadOf = (note: GranolaNoteSnapshot) => {
  const reason = rejectedReason(note);
  if (reason !== null) return TriggerEventPayload.cases.GranolaNoteRejected.make({ reason });
  return TriggerEventPayload.cases.GranolaNote.make({
    title: note.title,
    attendees: note.attendees,
    calendarEvent: note.calendarEvent,
    summary: note.summary ?? "",
    transcript: note.transcript ?? "",
  });
};

const eventOf = Effect.fn("GranolaSource.eventOf")(function* (
  coordination: CoordinationService,
  note: GranolaNoteSnapshot,
) {
  const key = WorkItemRef.cases.GranolaNote.make(
    { connection: note.connection, noteId: note.noteId },
    { disableChecks: true },
  );
  const prior = yield* coordination
    .read(key)
    .pipe(
      Effect.mapError((error) =>
        adapterFailure("unavailable", `Could not read the prior Granola revision: ${error.message}`),
      ),
    );
  const rejectedGeneratedRevision =
    prior.park !== null &&
    ParkReason.guards.PlanRejected(prior.park.reason) &&
    prior.park.reason.entry === generatedKey;
  const isGeneratedRevision = prior.revision === null || rejectedGeneratedRevision;
  return {
    key,
    revision: note.updatedAt,
    cause: Cause.cases.Unknown.make({}),
    atMillis: note.updatedAtMillis,
    entry: isGeneratedRevision ? generatedKey : editedKey,
    workspace: null,
    subject: providerSubject(note.title, null),
    payload: payloadOf(note),
  } satisfies TriggerEvent;
});

const updatedAfter = (subscriptions: ReadonlyArray<TriggerSubscription>, now: number) =>
  Math.min(...subscriptions.map(({ catchUp }) => catchUp?.since ?? now));

function pollGranola(
  connections: ConnectionStoreService,
  adapters: GranolaSourceAdapters,
  coordination: CoordinationService,
  updatedAfterMillis: number,
) {
  return Effect.gen(function* () {
    const connection = yield* connections
      .findSystem("granola")
      .pipe(Effect.mapError((error) => connectionFailure(error.message)));
    if (connection === null) return yield* connectionFailure("Granola Connection is not established");
    const readiness = yield* connections.readiness(connection.id);
    if (Predicate.isTagged(readiness, "NotReady")) return yield* connectionFailure(readiness.reason);
    const credential = yield* connections
      .bearer(connection.id)
      .pipe(Effect.mapError((error) => connectionFailure(error.message)));
    const adapter = credential.source === "stored-oauth" ? adapters.mcp : adapters.rest;
    const notes = yield* adapter.read(credential, connection.id, updatedAfterMillis);
    return yield* Effect.forEach(notes, (note) => eventOf(coordination, note), { concurrency: 1 });
  });
}

export const granolaSourceOf = (
  connections: ConnectionStoreService,
  adapters: GranolaSourceAdapters,
  coordination: CoordinationService,
) =>
  ({
    id: "granola",
    entries: granolaEntries,
    availability: (_entry) =>
      Effect.gen(function* () {
        const connection = yield* connections.findSystem("granola");
        if (connection === null) return WorkflowAvailability.cases.ConnectionNeeded.make({});
        const readiness = yield* connections.readiness(connection.id);
        return Predicate.isTagged(readiness, "NotReady")
          ? WorkflowAvailability.cases.Unavailable.make({ reason: readiness.reason }, { disableChecks: true })
          : WorkflowAvailability.cases.Available.make({});
      }).pipe(
        Effect.catch((error) =>
          Effect.succeed(
            WorkflowAvailability.cases.Unavailable.make({ reason: error.message }, { disableChecks: true }),
          ),
        ),
      ),
    observe: (subscriptions) => {
      if (subscriptions.length === 0) return Stream.empty;
      const next = (state: { readonly watermark: number; readonly first: boolean }) =>
        (state.first ? Effect.void : Effect.sleep("60 seconds")).pipe(
          Effect.andThen(pollGranola(connections, adapters, coordination, state.watermark)),
          Effect.map(
            (events) =>
              [
                events,
                {
                  watermark: events.reduce(
                    (latest, event) => Math.max(latest, event.atMillis),
                    state.watermark,
                  ),
                  first: false,
                },
              ] satisfies readonly [
                ReadonlyArray<TriggerEvent>,
                { readonly watermark: number; readonly first: boolean },
              ],
          ),
        );
      return Stream.unwrap(
        Clock.currentTimeMillis.pipe(
          Effect.map((now) =>
            Stream.unfold({ watermark: updatedAfter(subscriptions, now), first: true }, next),
          ),
        ),
      ).pipe(Stream.flatMap(Stream.fromIterable));
    },
  }) satisfies TriggerSource;
