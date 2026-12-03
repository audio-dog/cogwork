import {
  BranchName,
  RunPlanWorkContextProse,
  StackedOn,
  WorkflowAvailability,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowNodeId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { clockEntries } from "./clock-source";
import { Coordination } from "./coordination";
import { DaemonEventBus, make as makeDaemonEventBus } from "./daemon-event-bus";
import { IssueTracker, makeEmpty as makeEmptyIssueTracker } from "./issue-tracker";
import { emptyRegistry } from "./projector";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { scriptedSource } from "./scripted-source";
import { StackSelection } from "./stack-selection";
import { trackerTriggerEntries } from "./tracker-trigger-source";
import { make } from "./trigger-observation";
import type { TriggerAdmission } from "./trigger-observation-admission";
import {
  conditionStateOf,
  coordinationService,
  document,
  event,
  issueHasLabelKey,
  labelledIssueEvent,
  lineage,
  makeWorkspaceObservation,
  notBlockedLabelDocument,
  notBlockedVerdict,
  record,
  selectedIssueId,
  subscription,
  workflowService,
  observationServicesLayer,
} from "./trigger-observation-fixtures";
import { makeMemoryTriggerObservationStore, TriggerObservationStore } from "./trigger-observation-store";
import { ItemRead, Recheck, SourceFailure, type TriggerSource, TriggerSources } from "./trigger-source";
import { Workflows } from "./workflow";

describe("TriggerObservation recheck", () => {
  const notBlocked = WorkflowCatalogKey.make("schedule.not-blocked");
  const nextOperation = WorkflowNodeId.make("next");
  const hourlyEntry = WorkflowCatalogKey.make("schedule.hourly");
  const filtered = WorkflowDocument.make({
    ...document,
    triggers: document.triggers.map((trigger) => ({ ...trigger, filters: [{ entry: notBlocked }] })),
  });
  const changedEntry = WorkflowDocument.make({
    ...filtered,
    triggers: filtered.triggers.map((trigger) => ({ ...trigger, entry: hourlyEntry })),
  });
  const storedBeforeTheFilter: TriggerAdmission = { event, subscription, lineage };
  const workContext = RunPlanWorkContextProse.make({ body: "Read before the Claim", comments: [] });
  const notRead = Recheck.Matches({ workContext: undefined, stackedOn: undefined });
  const revisionsOf = (admissions: ReadonlyArray<TriggerAdmission>) =>
    admissions.map(({ event: admitted }) => admitted.revision);

  const blockedRead: NonNullable<TriggerSource["readItem"]> = () =>
    Effect.succeed(
      ItemRead.Current({
        filters: [{ filter: notBlocked, holds: false, reason: "blocked by #9" }],
        workContext,
      }),
    );

  const recheckWith = Effect.fn("TriggerObservationTest.recheckWith")(function* (
    published: WorkflowDocument,
    admission: TriggerAdmission,
    readItem = blockedRead,
  ) {
    const source: TriggerSource = {
      id: "clock",
      entries: clockEntries,
      availability: () => Effect.succeed(WorkflowAvailability.cases.Available.make({})),
      observe: () => Stream.empty,
      readItem,
    };
    const observation = yield* make.pipe(
      Effect.provide(observationServicesLayer),
      Effect.provideService(Workflows, workflowService(yield* Ref.make(record(true, published)))),
      Effect.provideService(
        Coordination,
        coordinationService(Effect.succeed([]), yield* Ref.make(0), yield* Ref.make<string | null>(null)),
      ),
      Effect.provideService(TriggerSources, [source]),
      Effect.provideService(TriggerObservationStore, yield* makeMemoryTriggerObservationStore),
      Effect.provideService(DaemonEventBus, yield* makeDaemonEventBus),
      Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
      Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
    );
    return yield* observation.recheck(admission);
  });

  it.effect(
    "checks an admission against the published Trigger, not the subscription it was stored with",
    () =>
      Effect.gen(function* () {
        assert.deepStrictEqual(storedBeforeTheFilter.subscription.filters, []);
        assert.deepStrictEqual(
          yield* recheckWith(filtered, storedBeforeTheFilter),
          Recheck.Waiting({ reason: "blocked by #9" }),
        );
      }).pipe(Effect.scoped),
  );

  it.effect("does not check an admission handed off past the Trigger's start Operation", () =>
    Effect.gen(function* () {
      const handedOff: TriggerAdmission = {
        ...storedBeforeTheFilter,
        subscription: { ...subscription, operation: nextOperation },
      };

      assert.deepStrictEqual(yield* recheckWith(filtered, handedOff), notRead);
    }).pipe(Effect.scoped),
  );

  it.effect("does not check an admission whose Trigger now names another entry", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* recheckWith(changedEntry, storedBeforeTheFilter), notRead);
    }).pipe(Effect.scoped),
  );

  it.effect.each([
    {
      case: "gives the read's Work context to an item that passes its Trigger's filters",
      stackSelection: {},
      matches: Recheck.Matches({ workContext, stackedOn: undefined }),
    },
    {
      case: "gives no stackedOn to an item that the read starts from the base branch",
      stackSelection: { stackSelection: StackSelection.cases.BaseBranch.make({ branch: "main" }) },
      matches: Recheck.Matches({ workContext, stackedOn: undefined }),
    },
    {
      case: "gives the stackedOn of the read's selection to an item that the read stacks",
      stackSelection: {
        stackSelection: StackSelection.cases.StackedOn.make({
          pullRequest: 21,
          headBranch: "6-work",
          stack: 3,
        }),
      },
      matches: Recheck.Matches({
        workContext,
        stackedOn: StackedOn.make({ pullRequest: 21, headBranch: BranchName.make("6-work"), stack: 3 }),
      }),
    },
  ])("$case", ({ stackSelection, matches }) =>
    Effect.gen(function* () {
      const unblocked = () =>
        Effect.succeed(
          ItemRead.Current({
            filters: [{ filter: notBlocked, holds: true, reason: null }],
            workContext,
            ...stackSelection,
          }),
        );

      assert.deepStrictEqual(yield* recheckWith(filtered, storedBeforeTheFilter, unblocked), matches);
    }).pipe(Effect.scoped),
  );

  it.effect("ends an item that the read shows ended", () =>
    Effect.gen(function* () {
      const merged = () => Effect.succeed(ItemRead.Ended({ reason: "#10 is merged" }));

      assert.deepStrictEqual(
        yield* recheckWith(filtered, storedBeforeTheFilter, merged),
        Recheck.Ended({ reason: "#10 is merged" }),
      );
    }).pipe(Effect.scoped),
  );

  it.effect("keeps an item waiting when the source cannot read it", () =>
    Effect.gen(function* () {
      const unreadable = () =>
        Effect.fail(
          new SourceFailure({
            source: "clock",
            reason: "unavailable",
            retryAfterMillis: null,
            message: "down",
          }),
        );

      assert.deepStrictEqual(
        yield* recheckWith(filtered, storedBeforeTheFilter, unreadable),
        Recheck.Waiting({ reason: "its source cannot read it: down" }),
      );
    }).pipe(Effect.scoped),
  );

  it.effect("keeps an item waiting after a read shows it fails a filter, until a poll shows it passes", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(1_000);
      const scripted = yield* scriptedSource("github", trackerTriggerEntries("github"));
      const { observation } = yield* makeWorkspaceObservation({
        document: yield* notBlockedLabelDocument(issueHasLabelKey),
        sources: [
          {
            ...scripted.source,
            readItem: () =>
              Effect.succeed(
                ItemRead.Current({ filters: notBlockedVerdict(false, "blocked by #9"), workContext }),
              ),
          },
        ],
      });
      const labelled = labelledIssueEvent(selectedIssueId, 1_500);
      const report = (holds: boolean) =>
        scripted
          .emit(conditionStateOf(labelled, notBlockedVerdict(holds)))
          .pipe(Effect.andThen(TestClock.adjust("1 second")));
      yield* report(true);
      const [held] = yield* observation.eligible;
      if (held === undefined) return assert.fail("the labelled issue is not eligible");

      const read = yield* observation.recheck(held);
      const afterRead = revisionsOf(yield* observation.eligible);
      yield* report(true);

      assert.deepStrictEqual(
        [read, afterRead, revisionsOf(yield* observation.eligible)],
        [Recheck.Waiting({ reason: "blocked by #9" }), [], [labelled.revision]],
      );
    }).pipe(Effect.scoped),
  );
});
