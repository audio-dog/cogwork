import {
  AttemptRecord,
  type HandbackRecord,
  keyOf,
  LineageId,
  ParkRecord,
  type WorkItemRef,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { Coordination, type CoordinationService, fold } from "./coordination";
import { DaemonEventBus, make as makeDaemonEventBus } from "./daemon-event-bus";
import { IssueTracker, makeEmpty as makeEmptyIssueTracker } from "./issue-tracker";
import { emptyRegistry } from "./projector";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { make } from "./trigger-observation";
import type { TriggerAdmission } from "./trigger-observation-admission";
import {
  coordinationService,
  event,
  lineage,
  memoryStoreWith,
  otherWorkflowId,
  record,
  selectedWorkspaceId,
  subscription,
  workflowId,
  workflowService,
} from "./trigger-observation-fixtures";
import { TriggerObservationStore } from "./trigger-observation-store";
import { type TriggerEvent, TriggerSources } from "./trigger-source";
import { Workflows, type WorkflowsService } from "./workflow";

const observeWaitingOrder = Effect.fn("TriggerObservationTest.observeWaitingOrder")(function* () {
  const waiting = (revision: string, priority: TriggerEvent["priority"], atMillis: number) => {
    const key = { _tag: "ScheduleInstant", workflow: workflowId, instantMillis: atMillis } as const;
    return {
      event: { ...event, key, revision, priority, atMillis },
      subscription,
      lineage: { root: LineageId.make(keyOf(key)), parent: null, hop: 0 },
    } satisfies TriggerAdmission;
  };
  const actedAdmission = waiting("acted", "low", 4);
  const admissions = [
    waiting("old-low", "low", 1),
    waiting("new-urgent", "urgent", 3),
    waiting("old-urgent", "urgent", 2),
    actedAdmission,
  ];
  const revisions = new Map(
    admissions.map(({ event: candidate }) => [keyOf(candidate.key), candidate.revision]),
  );
  const coordination = {
    ...coordinationService(
      yield* Ref.make<string | null>(null),
      yield* Ref.make(0),
      yield* Ref.make<string | null>(null),
    ),
    read: (ref: WorkItemRef) => {
      const actedOn = keyOf(ref) === keyOf(actedAdmission.event.key);
      const attempts = actedOn
        ? [
            AttemptRecord.make({
              operation: { workflow: workflowId, operation: subscription.operation },
              outcome: "succeeded",
              atMillis: 1,
              lineage: actedAdmission.lineage,
            }),
          ]
        : [];
      return Effect.succeed(
        fold(
          {
            claim: null,
            attempts,
            handbacks: [],
            parks: [],
            revision: { observed: revisions.get(keyOf(ref)) ?? event.revision, processed: null },
          },
          "cogwork",
          0,
        ),
      );
    },
  } satisfies CoordinationService;
  const store = yield* memoryStoreWith(coordination);
  yield* store.putAll(admissions);
  const observation = yield* make.pipe(
    Effect.provideService(Workflows, workflowService(yield* Ref.make(record(true)))),
    Effect.provideService(Coordination, coordination),
    Effect.provideService(TriggerSources, []),
    Effect.provideService(TriggerObservationStore, store),
    Effect.provideService(DaemonEventBus, yield* makeDaemonEventBus),
    Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
    Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
  );
  return observation;
});

const observeDisabledSibling = Effect.fn("TriggerObservationTest.observeDisabledSibling")(function* () {
  const current = yield* Ref.make(record(true));
  const processed = yield* Ref.make<string | null>(null);
  const observed = yield* Ref.make(0);
  const sourceRevision = yield* Ref.make<string | null>(event.revision);
  const store = yield* memoryStoreWith(coordinationService(processed, observed, sourceRevision));
  const enabledAdmission = { event, subscription, lineage };
  const disabledAdmission = {
    ...enabledAdmission,
    subscription: { ...subscription, workflow: otherWorkflowId },
  };
  yield* store.putAll([enabledAdmission, disabledAdmission]);
  const workflows = {
    ...workflowService(current),
    list: Effect.succeed({
      workflows: [record(true), { ...record(false), id: otherWorkflowId }],
      unreadable: [],
    }),
  } satisfies WorkflowsService;
  const observation = yield* make.pipe(
    Effect.provideService(Workflows, workflows),
    Effect.provideService(Coordination, coordinationService(processed, observed, sourceRevision)),
    Effect.provideService(TriggerSources, []),
    Effect.provideService(TriggerObservationStore, store),
    Effect.provideService(DaemonEventBus, yield* makeDaemonEventBus),
    Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
    Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
  );
  return { observation, store, processed, enabledAdmission };
});

describe("TriggerObservation", () => {
  it.effect("orders waiting work by prior Workflow action, priority, then oldest revision", () =>
    Effect.gen(function* () {
      const observation = yield* observeWaitingOrder();
      const queued = (yield* observation.queue).queued;
      const eligible = yield* observation.eligible;

      assert.deepStrictEqual(
        eligible.map(({ event: candidate }) => candidate.revision),
        ["acted", "old-urgent", "new-urgent", "old-low"],
      );
      assert.deepStrictEqual(
        queued.map(({ place, workItem }) => [place, String(workItem)]),
        eligible.map(({ event: candidate }, index) => [index + 1, keyOf(candidate.key)]),
      );
    }).pipe(Effect.scoped),
  );

  it.effect("offers one conversation revision at a time", () =>
    Effect.gen(function* () {
      const current = yield* Ref.make(record(true));
      const processed = yield* Ref.make<string | null>(null);
      const observed = yield* Ref.make(0);
      const sourceRevision = yield* Ref.make<string | null>("200.000");
      const store = yield* memoryStoreWith(coordinationService(processed, observed, sourceRevision));
      const conversation = {
        _tag: "SlackConversation",
        team: "T123",
        channel: "C123",
        threadTs: "100.000",
      } as const;
      const admission = (revision: string, atMillis: number) => ({
        event: { ...event, key: conversation, revision, atMillis },
        subscription,
        lineage: { ...lineage, root: Schema.decodeSync(LineageId)(keyOf(conversation)) },
      });
      yield* store.putAll([admission("200.000", 200_000), admission("100.000", 100_000)]);
      const observation = yield* make.pipe(
        Effect.provideService(Workflows, workflowService(current)),
        Effect.provideService(Coordination, coordinationService(processed, observed, sourceRevision)),
        Effect.provideService(TriggerSources, []),
        Effect.provideService(TriggerObservationStore, store),
        Effect.provideService(DaemonEventBus, yield* makeDaemonEventBus),
        Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
        Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
      );

      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event: candidate }) => candidate.revision),
        ["100.000"],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("keeps a later conversation revision behind an exhausted operation park", () =>
    Effect.gen(function* () {
      const current = yield* Ref.make(record(true));
      const processed = yield* Ref.make<string | null>("100.000");
      const observed = yield* Ref.make(0);
      const sourceRevision = yield* Ref.make<string | null>("200.000");
      const store = yield* memoryStoreWith(coordinationService(processed, observed, sourceRevision));
      const conversation = {
        _tag: "SlackConversation",
        team: "T123",
        channel: "C123",
        threadTs: "100.000",
      } as const;
      const operation = { workflow: subscription.workflow, operation: subscription.operation };
      const conversationLineage = {
        ...lineage,
        root: yield* Schema.decodeEffect(LineageId)(keyOf(conversation)),
      };
      const laterAdmission = {
        event: { ...event, key: conversation, revision: "200.000", atMillis: 200_000 },
        subscription,
        lineage: conversationLineage,
      };
      yield* store.putAll([laterAdmission]);
      const parkedCoordination = {
        ...coordinationService(processed, observed, sourceRevision),
        read: () =>
          Effect.succeed(
            fold(
              {
                claim: null,
                attempts: [100_000, 110_000, 120_000].map((atMillis) =>
                  AttemptRecord.make({
                    operation,
                    outcome: "failed",
                    atMillis,
                    lineage: conversationLineage,
                  }),
                ),
                handbacks: [],
                parks: [
                  ParkRecord.make({
                    reason: { _tag: "Exhausted", reason: "failure limit" },
                    operation,
                    atMillis: 300_000,
                  }),
                ],
                revision: { observed: "200.000", processed: "100.000" },
              },
              "cogwork",
              0,
            ),
          ),
      } satisfies CoordinationService;
      const observation = yield* make.pipe(
        Effect.provideService(Workflows, workflowService(current)),
        Effect.provideService(Coordination, parkedCoordination),
        Effect.provideService(TriggerSources, []),
        Effect.provideService(TriggerObservationStore, store),
        Effect.provideService(DaemonEventBus, yield* makeDaemonEventBus),
        Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
        Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
      );

      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event: candidate }) => candidate.revision),
        [],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("removes disabled siblings before offering an admission", () =>
    Effect.gen(function* () {
      const { observation, store, processed, enabledAdmission } = yield* observeDisabledSibling();

      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ subscription: candidate }) => candidate.workflow),
        [workflowId],
      );
      yield* store.complete(enabledAdmission, "acted");
      assert.deepStrictEqual(yield* store.admissions, []);
      assert.strictEqual(yield* Ref.get(processed), event.revision);
    }).pipe(Effect.scoped),
  );

  it.effect("reads the queue without completing a disabled sibling", () =>
    Effect.gen(function* () {
      const { observation, store, processed } = yield* observeDisabledSibling();

      assert.deepStrictEqual(
        (yield* observation.queue).queued.map(({ workflow }) => workflow),
        [workflowId],
      );
      assert.strictEqual((yield* store.admissions).length, 2);
      assert.strictEqual(yield* Ref.get(processed), null);
    }).pipe(Effect.scoped),
  );

  it.effect("wakes one round when a pull request event starts after a stuck attempt", () =>
    Effect.gen(function* () {
      const pullRequest = { _tag: "PullRequest", workspace: selectedWorkspaceId, number: 7 } as const;
      const operation = { workflow: subscription.workflow, operation: subscription.operation };
      const pullLineage = { ...lineage, root: yield* Schema.decodeEffect(LineageId)(keyOf(pullRequest)) };
      const admission = (revision: string, atMillis: number) => ({
        event: { ...event, key: pullRequest, revision, atMillis },
        subscription,
        lineage: pullLineage,
      });
      const handbacks = yield* Ref.make<ReadonlyArray<HandbackRecord>>([]);
      const read = () =>
        Ref.get(handbacks).pipe(
          Effect.map((recorded) =>
            fold(
              {
                claim: null,
                attempts: [
                  AttemptRecord.make({
                    operation,
                    outcome: "failed",
                    atMillis: 5_000,
                    lineage: pullLineage,
                  }),
                ],
                handbacks: recorded,
                parks: [
                  ParkRecord.make({
                    reason: { _tag: "Stuck", summary: "needs a person" },
                    operation,
                    atMillis: 5_001,
                  }),
                ],
                revision: { observed: "checks:head:test", processed: null },
              },
              "cogwork",
              0,
            ),
          ),
        );
      const coordination = {
        ...coordinationService(
          yield* Ref.make<string | null>(null),
          yield* Ref.make(0),
          yield* Ref.make<string | null>(null),
        ),
        read,
        handBack: (_ref: WorkItemRef, input: { readonly by: string }) =>
          Ref.update(handbacks, (current) => [
            ...current,
            { by: input.by, note: null, atMillis: 9_000 },
          ]).pipe(Effect.andThen(read())),
      } satisfies CoordinationService;
      const store = yield* memoryStoreWith(coordination);
      yield* store.putAll([
        admission("review-comment-1", 1_000),
        admission("conflict:head:base-1", 4_000),
        admission("conflict:head:base-2", 4_000),
      ]);
      const observation = yield* make.pipe(
        Effect.provideService(Workflows, workflowService(yield* Ref.make(record(true)))),
        Effect.provideService(Coordination, coordination),
        Effect.provideService(TriggerSources, []),
        Effect.provideService(TriggerObservationStore, store),
        Effect.provideService(DaemonEventBus, yield* makeDaemonEventBus),
        Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
        Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
      );
      const offered = () =>
        observation.eligible.pipe(
          Effect.map((admissions) => admissions.map(({ event: candidate }) => candidate.revision)),
        );

      assert.deepStrictEqual(yield* offered(), []);
      assert.deepStrictEqual(yield* Ref.get(handbacks), []);

      yield* store.putAll([admission("review-comment-2", 6_000), admission("checks:head:test", 7_000)]);

      assert.deepStrictEqual(yield* offered(), ["checks:head:test"]);
      assert.deepStrictEqual(yield* offered(), ["checks:head:test"]);
      assert.deepStrictEqual(
        (yield* Ref.get(handbacks)).map(({ by }) => by),
        ["cogwork"],
      );
      assert.deepStrictEqual(
        (yield* store.admissions).map(({ event: candidate }) => candidate.revision),
        ["checks:head:test"],
      );
    }).pipe(Effect.scoped),
  );
});
