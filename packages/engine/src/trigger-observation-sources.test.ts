import {
  connectionIdOf,
  IssueTrackerError,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowNodeId,
  type WorkflowRecord,
  WorkItemId,
  WorkspaceConfig,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { clockEntries } from "./clock-source";
import { Coordination } from "./coordination";
import { DaemonEventBus, make as makeDaemonEventBus } from "./daemon-event-bus";
import { granolaEntries } from "./granola-source";
import { IssueTracker, makeEmpty as makeEmptyIssueTracker } from "./issue-tracker";
import { LinearClient } from "./linear/client";
import type { LinearTeamRef } from "./linear/client-transport";
import { makeIssueReads } from "./linear/host";
import { emptyRegistry } from "./projector";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { makeScriptedSource } from "./scripted-source";
import { makeTrackerTriggerSource, trackerTriggerEntries } from "./tracker-trigger-source";
import { make } from "./trigger-observation";
import {
  coordinationService,
  event,
  granolaDocument,
  granolaEntry,
  issueHasLabelKey,
  makeWorkspaceObservation,
  record,
  scheduledInstant,
  selectedDocument,
  selectedEvent,
  selectedWorkspaceId,
  sourceFailingOnce,
  subscription,
  triggerId,
  ungatedWorkspace,
  workflowService,
} from "./trigger-observation-fixtures";
import { makeMemoryTriggerObservationStore, TriggerObservationStore } from "./trigger-observation-store";
import { SourceFailure, TriggerSources } from "./trigger-source";
import { Workflows } from "./workflow";

describe("TriggerObservation", () => {
  it.effect("admits once and stops the source after switch-off", () =>
    Effect.gen(function* () {
      const current = yield* Ref.make(record(true));
      const processed = yield* Ref.make<string | null>(null);
      const observed = yield* Ref.make(0);
      const sourceRevision = yield* Ref.make<string | null>(null);
      const scripted = yield* makeScriptedSource("clock", clockEntries);
      const store = yield* makeMemoryTriggerObservationStore;
      const bus = yield* makeDaemonEventBus;
      const observation = yield* make.pipe(
        Effect.provideService(Workflows, workflowService(current)),
        Effect.provideService(Coordination, coordinationService(processed, observed, sourceRevision)),
        Effect.provideService(TriggerSources, [scripted.source]),
        Effect.provideService(TriggerObservationStore, store),
        Effect.provideService(DaemonEventBus, bus),
        Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
        Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
      );
      yield* Effect.yieldNow;
      yield* observation.refresh;
      const changed = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.forkChild({ startImmediately: true }),
      );
      yield* scripted.emit(event);
      yield* Fiber.join(changed);

      assert.lengthOf(yield* observation.eligible, 1);
      assert.strictEqual(yield* Ref.get(observed), 1);
      assert.lengthOf(yield* scripted.subscriptions, 1);

      const redelivery = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("1 second"),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* scripted.emit(event);
      yield* TestClock.adjust("1 second");
      assert.isTrue(Option.isNone(yield* Fiber.join(redelivery)));

      yield* Ref.set(current, record(false));
      const declined = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("1 second"),
        Effect.forkChild({ startImmediately: true }),
      );
      const nextInstant = scheduledInstant + 86_400_000;
      yield* scripted.emit({
        ...event,
        key: { ...event.key, instantMillis: nextInstant },
        revision: String(nextInstant),
        atMillis: nextInstant,
      });
      yield* TestClock.adjust("1 second");

      assert.isTrue(Option.isNone(yield* Fiber.join(declined)));
      assert.strictEqual(yield* Ref.get(observed), 2);

      yield* bus.publish({ _tag: "WorkflowChanged", workflow: record(false) });
      yield* Effect.yieldNow;

      assert.deepStrictEqual(yield* observation.eligible, []);
      assert.deepStrictEqual(yield* scripted.subscriptions, []);
    }).pipe(Effect.scoped),
  );

  it.effect("admits an item that already matched a condition at switch-on", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(1_000);
      const labelParameters = [{ id: "label", value: "needs-triage" }];
      const labelDocument = yield* Schema.decodeEffect(WorkflowDocument)({
        ...selectedDocument,
        triggers: [
          {
            id: triggerId,
            entry: issueHasLabelKey,
            parameters: labelParameters,
            start: subscription.operation,
          },
        ],
      });
      const { observation, scripted } = yield* makeWorkspaceObservation({
        document: labelDocument,
        source: { id: "github", entries: trackerTriggerEntries("github") },
      });
      const changed = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("1 second"),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* scripted.emit({
        ...selectedEvent,
        entry: issueHasLabelKey,
        revision: "label:needs-triage:999",
        atMillis: 999,
        parameters: labelParameters,
      });
      yield* TestClock.adjust("1 second");
      const admitted = yield* Fiber.join(changed);

      assert.deepStrictEqual(
        Option.map(admitted, (admissions) => admissions.map(({ event }) => event.revision)),
        Option.some(["label:needs-triage:999"]),
      );
    }).pipe(Effect.scoped),
  );

  it.effect.each([
    {
      name: "restarts a rate-limited source only after Retry-After",
      failure: { reason: "rate-limited", retryAfterMillis: 12_000 },
      waitMillis: 12_000,
    },
    {
      name: "waits one poll interval before it restarts a source that failed with no retry delay",
      failure: { reason: "unavailable", retryAfterMillis: null },
      waitMillis: 60_000,
    },
  ] as const)("$name", ({ failure, waitMillis }) =>
    Effect.gen(function* () {
      yield* TestClock.setTime(1_000_000);
      const current = yield* Ref.make(record(true));
      const processed = yield* Ref.make<string | null>(null);
      const observed = yield* Ref.make(0);
      const sourceRevision = yield* Ref.make<string | null>(null);
      const starts = yield* Ref.make(0);
      const store = yield* makeMemoryTriggerObservationStore;
      const bus = yield* makeDaemonEventBus;
      const failing = sourceFailingOnce(
        starts,
        new SourceFailure({ source: "clock", message: "wait", ...failure }),
      );
      const observation = yield* make.pipe(
        Effect.provideService(Workflows, workflowService(current)),
        Effect.provideService(Coordination, coordinationService(processed, observed, sourceRevision)),
        Effect.provideService(TriggerSources, [failing]),
        Effect.provideService(TriggerObservationStore, store),
        Effect.provideService(DaemonEventBus, bus),
        Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
        Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
      );
      yield* Effect.yieldNow;
      yield* observation.refresh;
      yield* Effect.yieldNow;

      assert.strictEqual(yield* Ref.get(starts), 1);
      yield* TestClock.adjust(waitMillis - 1);
      yield* observation.refresh;
      assert.strictEqual(yield* Ref.get(starts), 1);
      yield* TestClock.adjust(1);
      yield* Effect.yieldNow;
      yield* observation.refresh;
      yield* Effect.yieldNow;
      assert.strictEqual(yield* Ref.get(starts), 2);
    }).pipe(Effect.scoped),
  );

  it.effect("keeps a tracker source's cursors when a Workflow change restarts its stream", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(864_000_000);
      const changedReads = yield* Ref.make<ReadonlyArray<number>>([]);
      const emptyTracker = yield* makeEmptyIssueTracker;
      const tracker = makeTrackerTriggerSource(
        "github",
        {
          ...emptyTracker,
          openItemsChangedSince: (_workspace, sinceMillis) =>
            Ref.update(changedReads, (reads) => [...reads, sinceMillis("acme/example")]).pipe(
              Effect.map(() => ({ targets: [{ target: "acme/example", items: [] }], failures: [] })),
            ),
        },
        Effect.succeed({ workspaces: [ungatedWorkspace], failures: [] }),
        null,
      );
      const commentTrigger = (id: string) => ({
        id: Schema.decodeSync(WorkflowNodeId)(id),
        entry: Schema.decodeSync(WorkflowCatalogKey)("github.new-comment-from-person"),
        parameters: [{ id: "label", value: id }],
        start: subscription.operation,
      });
      const commentRecord = (triggers: ReadonlyArray<string>) =>
        record(
          true,
          Schema.decodeSync(WorkflowDocument)({
            ...selectedDocument,
            triggers: triggers.map(commentTrigger),
          }),
        );
      const current = yield* Ref.make(commentRecord(["first"]));
      const processed = yield* Ref.make<string | null>(null);
      const observed = yield* Ref.make(0);
      const sourceRevision = yield* Ref.make<string | null>(null);
      const store = yield* makeMemoryTriggerObservationStore;
      const bus = yield* makeDaemonEventBus;
      yield* make.pipe(
        Effect.provideService(Workflows, workflowService(current)),
        Effect.provideService(Coordination, coordinationService(processed, observed, sourceRevision)),
        Effect.provideService(TriggerSources, [tracker]),
        Effect.provideService(TriggerObservationStore, store),
        Effect.provideService(DaemonEventBus, bus),
        Effect.provideService(IssueTracker, emptyTracker),
        Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
      );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      const changed = commentRecord(["first", "second"]);
      yield* Ref.set(current, changed);
      yield* bus.publish({ _tag: "WorkflowChanged", workflow: changed });
      yield* Effect.yieldNow;

      assert.deepStrictEqual(yield* Ref.get(changedReads), [863_970_000, 863_970_000, 864_030_000]);
    }).pipe(Effect.scoped),
  );

  it.effect("restarts a connection-blocked source when Connections change", () =>
    Effect.gen(function* () {
      const current = yield* Ref.make(record(true));
      const processed = yield* Ref.make<string | null>(null);
      const observed = yield* Ref.make(0);
      const sourceRevision = yield* Ref.make<string | null>(null);
      const starts = yield* Ref.make(0);
      const store = yield* makeMemoryTriggerObservationStore;
      const bus = yield* makeDaemonEventBus;
      const blocked = sourceFailingOnce(
        starts,
        new SourceFailure({
          source: "clock",
          reason: "connection-not-ready",
          retryAfterMillis: null,
          message: "connect",
        }),
      );
      yield* make.pipe(
        Effect.provideService(Workflows, workflowService(current)),
        Effect.provideService(Coordination, coordinationService(processed, observed, sourceRevision)),
        Effect.provideService(TriggerSources, [blocked]),
        Effect.provideService(TriggerObservationStore, store),
        Effect.provideService(DaemonEventBus, bus),
        Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
        Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
      );
      yield* Effect.yieldNow;
      assert.strictEqual(yield* Ref.get(starts), 1);
      yield* TestClock.adjust("10 seconds");
      assert.strictEqual(yield* Ref.get(starts), 1);

      yield* bus.publish({
        _tag: "ConnectionsChanged",
        connections: { connections: [] },
        danglingWorkspaces: [],
      });
      yield* Effect.yieldNow;
      assert.strictEqual(yield* Ref.get(starts), 2);
    }).pipe(Effect.scoped),
  );

  it.effect("keeps the activated catch-up window while admitting events", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(1_000);
      const current = yield* Ref.make<WorkflowRecord>({
        ...record(true),
        workingCopy: granolaDocument,
        publishedCopy: granolaDocument,
      });
      const processed = yield* Ref.make<string | null>(null);
      const observed = yield* Ref.make(0);
      const sourceRevision = yield* Ref.make<string | null>(null);
      const scripted = yield* makeScriptedSource("granola", granolaEntries);
      const store = yield* makeMemoryTriggerObservationStore;
      const bus = yield* makeDaemonEventBus;
      const tracker = yield* makeEmptyIssueTracker;
      const observation = yield* make.pipe(
        Effect.provideService(Workflows, workflowService(current)),
        Effect.provideService(Coordination, coordinationService(processed, observed, sourceRevision)),
        Effect.provideService(TriggerSources, [scripted.source]),
        Effect.provideService(TriggerObservationStore, store),
        Effect.provideService(DaemonEventBus, bus),
        Effect.provideService(IssueTracker, tracker),
        Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
      );
      yield* Effect.yieldNow;
      yield* observation.refresh;
      const changes = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("1 second"),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* scripted.emit({
        key: {
          _tag: "GranolaNote",
          connection: connectionIdOf("granola", "person@example.com"),
          noteId: "note-before-switch-on",
        },
        revision: "2026-10-29T15:00:00.000Z",
        cause: { _tag: "Unknown" },
        atMillis: 999,
        entry: granolaEntry,
        workspace: null,
      });
      yield* TestClock.adjust("1 second");

      assert.isTrue(Option.isNone(yield* Fiber.join(changes)));
      assert.deepStrictEqual(yield* observation.eligible, []);
    }).pipe(Effect.scoped),
  );

  it.effect(
    "admits the issues of the Linear team that reads and names the failing team in the source's health until every team reads",
    () => {
      const platReads = { count: 0 };
      const auditIssue = {
        id: "issue-aud-1",
        identifier: "AUD-1",
        title: "Audit export",
        url: "https://linear.app/acme/issue/AUD-1",
        labels: ["needs-triage"],
        assignees: [],
        stateName: "Todo",
        stateType: "unstarted",
        openBlockers: 0,
        priority: "medium" as const,
        updatedAtMillis: 3_000,
        coordinationComments: [],
      };
      const observeLabelledIssues = (ref: LinearTeamRef) => {
        if (ref.team === "AUD") return Effect.succeed([auditIssue]);
        platReads.count += 1;
        return platReads.count === 1
          ? Effect.fail(
              new IssueTrackerError({ reason: "unavailable", message: "Linear team not found: PLAT" }),
            )
          : Effect.succeed([]);
      };
      const linearWorkspace = {
        ...ungatedWorkspace,
        config: Schema.decodeSync(WorkspaceConfig)({
          id: selectedWorkspaceId,
          displayName: "Test workspace",
          checkoutPath: "/repos/selected",
          issueTracker: { type: "linear", teams: ["AUD", "PLAT"] },
        }),
      };
      const registryState = { workspaces: [linearWorkspace], failures: [] };
      const labelDocument = Schema.decodeSync(WorkflowDocument)({
        ...selectedDocument,
        triggers: [
          {
            id: triggerId,
            entry: "linear.issue-has-label",
            parameters: [{ id: "label", value: "needs-triage" }],
            start: subscription.operation,
          },
        ],
      });
      const auditIssueId = Schema.decodeSync(WorkItemId)("AUD-1");
      return Effect.gen(function* () {
        const tracker = makeTrackerTriggerSource(
          "linear",
          makeIssueReads(yield* LinearClient),
          Effect.succeed(registryState),
          null,
        );
        const current = yield* Ref.make(record(true, labelDocument));
        const processed = yield* Ref.make<string | null>(null);
        const observed = yield* Ref.make(0);
        const sourceRevision = yield* Ref.make<string | null>(null);
        const observation = yield* make.pipe(
          Effect.provideService(Workflows, workflowService(current)),
          Effect.provideService(Coordination, coordinationService(processed, observed, sourceRevision)),
          Effect.provideService(TriggerSources, [tracker]),
          Effect.provideService(TriggerObservationStore, yield* makeMemoryTriggerObservationStore),
          Effect.provideService(DaemonEventBus, yield* makeDaemonEventBus),
          Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
          Effect.provideService(WorkspaceRegistry, readOnlyRegistry(registryState)),
        );
        const changed = yield* observation.changes.pipe(
          Stream.take(1),
          Stream.runCollect,
          Effect.timeoutOption("1 second"),
          Effect.forkChild({ startImmediately: true }),
        );
        yield* TestClock.adjust("1 second");
        const admitted = yield* Fiber.join(changed);
        const failingHealth = yield* observation.health;
        yield* TestClock.adjust("60 seconds");

        assert.deepStrictEqual(
          Option.map(admitted, (admissions) => admissions.map(({ event }) => event.key)),
          Option.some([{ _tag: "Issue", workspace: selectedWorkspaceId, id: auditIssueId }]),
        );
        assert.deepStrictEqual(failingHealth, [
          {
            source: "linear",
            status: "observing",
            message: "Linear team not found: PLAT (workspace selected)",
          },
        ]);
        assert.deepStrictEqual(yield* observation.health, [
          { source: "linear", status: "observing", message: null },
        ]);
      }).pipe(
        Effect.scoped,
        Effect.provide(
          Layer.mock(LinearClient, {
            observeLabelledIssues,
            readTriggerProse: () => Effect.succeed({ body: "", comments: [] }),
            labelAppliedAt: () => Effect.succeed(3_000),
          }),
        ),
      );
    },
  );
});
