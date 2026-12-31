import {
  Cause,
  keyOf,
  LineageId,
  ParkReason,
  RunPlanWorkContextProse,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowWorkspaceSelection,
  WorkItemId,
  WorkItemRef,
  WorkspaceConfig,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { type CoordinationService, fold } from "../coordination";
import { make as makeDaemonEventBus } from "../daemon-event-bus";
import {
  IssueTrackerError,
  makeEmpty as makeEmptyIssueTracker,
  type TrackerItem,
} from "../issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "../projector";
import { readOnlyRegistry } from "../registry-service";
import { clockSource } from "./clock-source";
import type { TriggerAdmission } from "./trigger-observation-admission";
import {
  coordinationService,
  lineage,
  record,
  selectedDocument,
  selectedEvent,
  selectedTrackerItem,
  selectedWorkspace,
  selectedWorkspaceId,
  subscription,
  workflowService,
  observationWith,
} from "./trigger-observation-fixtures";
import { makeMemoryTriggerObservationStore } from "./trigger-observation-store";
import {
  type SourceFailure,
  type SweepCandidate,
  type TriggerEvent,
  type TriggerSource,
} from "./trigger-source";

const observedOutcome = (revisions: ReadonlyMap<string, string>, item: string, revision: string) =>
  [
    revisions.get(item) === revision ? "redelivered" : "moved",
    new Map(revisions).set(item, revision),
  ] as const;

const workContextOf = (
  candidate: SweepCandidate,
): Effect.Effect<RunPlanWorkContextProse | undefined, SourceFailure> =>
  candidate.loadWorkContext ?? Effect.undefined;

const gatedSweepDocument = (source: string) =>
  Schema.decodeEffect(WorkflowDocument)({
    ...selectedDocument,
    triggers: [
      {
        id: "sweep",
        entry: "schedule.sweep",
        parameters: [
          { id: "hour", value: "0" },
          { id: "minute", value: "1" },
          { id: "zone", value: "UTC" },
          { id: "source", value: source },
          { id: "state", value: "parked" },
          { id: "idle-days", value: "30" },
        ],
        start: "summarize",
      },
    ],
  });

const parkedCoordination = Effect.fn("TriggerObservationTest.parkedCoordination")(function* (
  atMillis: number,
) {
  const unparked = coordinationService(
    Effect.succeed([]),
    yield* Ref.make(0),
    yield* Ref.make<string | null>(null),
  );
  return {
    ...unparked,
    read: (ref) =>
      unparked.read(ref).pipe(
        Effect.map((view) => ({
          ...view,
          park: { reason: ParkReason.cases.Stuck.make({ summary: "parked" }), atMillis },
        })),
      ),
  } satisfies CoordinationService;
});

type AdmissionChange = (
  store: Effect.Success<typeof makeMemoryTriggerObservationStore>,
  admission: TriggerAdmission,
) => Effect.Effect<void>;
const leaveAdmission: AdmissionChange = () => Effect.void;
const processAdmission: AdmissionChange = (store, admission) => store.complete(admission, "acted");
const withdrawAdmission: AdmissionChange = (store, admission) => store.complete(admission, "withdrawn");

describe("TriggerObservation", () => {
  it.effect("sweeps 60 parked idle issues across two ticks without repeating the first 50", () =>
    Effect.gen(function* () {
      const start = Date.UTC(2026, 0, 1);
      const day = 86_400_000;
      yield* TestClock.setTime(start);
      const sweepDocument = yield* Schema.decodeEffect(WorkflowDocument)({
        name: "Staleness sweep",
        workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
        triggers: [
          {
            id: "sweep",
            entry: "schedule.sweep",
            parameters: [
              { id: "hour", value: "0" },
              { id: "minute", value: "1" },
              { id: "zone", value: "UTC" },
              { id: "source", value: "trackers" },
              { id: "state", value: "parked" },
              { id: "idle-days", value: "30" },
            ],
            start: "judge",
          },
        ],
        operations: [
          {
            id: "judge",
            name: "Judge",
            instructionPackage: null,
            instruction: "Judge the parked issue.",
            permissionProfile: "read-only",
            commands: { allow: [], deny: [] },
            connections: [],
            requires: [],
            model: { harness: null, model: null, options: [] },
            forEach: null,
            questions: [],
            transitions: [
              {
                when: [],
                actions: [{ entry: "github.close-this-issue", parameters: [] }],
                handOff: null,
              },
            ],
            hints: [],
          },
        ],
      });
      const parked = (index: number, lastTouchedAtMillis: number) =>
        ({
          ...selectedTrackerItem,
          id: WorkItemId.make(`#${index}`),
          title: `Parked issue ${index}`,
          url: `https://github.com/acme/example/issues/${index}`,
          lastTouchedAtMillis,
        }) satisfies TrackerItem;
      const candidates = [
        ...Array.from({ length: 60 }, (_, index) => parked(index + 1, start - (120 - index) * day)),
        parked(61, start - day),
      ];
      const linearWorkspace: RegisteredWorkspace = {
        source: "test",
        contributions: [],
        config: yield* Schema.decodeEffect(WorkspaceConfig)({
          id: "linear",
          displayName: "linear",
          checkoutPath: "/repos/linear",
          issueTracker: { type: "linear", teams: ["LIN"] },
        }),
      };
      const current = yield* Ref.make(record(true, sweepDocument));
      const sourceRevisions = yield* Ref.make<ReadonlyMap<string, string>>(new Map());
      const coordination: CoordinationService = {
        fold,
        stackedOnIn: () => Effect.die("unused"),
        activeClaimsByUs: Effect.die("unused"),
        read: (ref) =>
          Ref.get(sourceRevisions).pipe(
            Effect.map((revisions) =>
              fold(
                {
                  claim: null,
                  attempts: [],
                  handbacks: [],
                  parks: WorkItemRef.guards.Issue(ref)
                    ? [{ reason: ParkReason.cases.Stuck.make({ summary: "parked" }), atMillis: 1 }]
                    : [],
                  revision: {
                    observed: revisions.get(keyOf(ref)) ?? "unobserved",
                    processed: {},
                  },
                },
                "cogwork",
                0,
              ),
            ),
          ),
        claim: () => Effect.die("unused"),
        release: () => Effect.die("unused"),
        recordAttempt: () => Effect.die("unused"),
        park: () => Effect.die("unused"),
        handBack: () => Effect.die("unused"),
        observe: (ref, revision) =>
          Ref.modify(sourceRevisions, (revisions) => observedOutcome(revisions, keyOf(ref), revision)),
        startOver: () => Effect.die("unused"),
        recordStackedOnClosed: () => Effect.die("unused"),
        clearStackedOnClosed: () => Effect.die("unused"),
        recordStackedOnMerged: () => Effect.die("unused"),
      };
      const store = yield* makeMemoryTriggerObservationStore;
      const emptyTracker = yield* makeEmptyIssueTracker;
      const startSweep = yield* Deferred.make<void>();
      const sweepSource = {
        ...clockSource,
        observe: (subscriptions, readPort) => {
          const subscription = subscriptions[0];
          if (subscription === undefined || readPort === undefined) {
            return Stream.empty;
          }
          const tick = (instant: number) =>
            Stream.fromEffect(readPort.sweep(subscription, instant)).pipe(
              Stream.flatMap((read) =>
                Stream.fromIterable(
                  read
                    .filter(({ lastTouchedAtMillis }) => lastTouchedAtMillis <= instant - 30 * day)
                    .toSorted(
                      (left, right) =>
                        left.lastTouchedAtMillis - right.lastTouchedAtMillis ||
                        keyOf(left.key).localeCompare(keyOf(right.key)),
                    )
                    .slice(0, 50),
                ),
              ),
              Stream.mapEffect((candidate) =>
                Effect.map(
                  workContextOf(candidate),
                  (workContext) =>
                    ({
                      key: candidate.key,
                      revision: `${subscription.workflow}:${instant}`,
                      cause: Cause.cases.Clock.make({}),
                      atMillis: instant,
                      entry: subscription.entry,
                      workspace: candidate.workspace,
                      target: { workflow: subscription.workflow, trigger: subscription.trigger },
                      workContext,
                      assignees: candidate.assignees,
                    }) satisfies TriggerEvent,
                ),
              ),
            );
          return Stream.fromEffect(Deferred.await(startSweep)).pipe(
            Stream.flatMap(() => Stream.concat(tick(start + 60_000), tick(start + day + 60_000))),
          );
        },
      } satisfies TriggerSource;
      const observation = yield* observationWith({
        workflows: workflowService(current),
        coordination,
        sources: [sweepSource],
        store,
        bus: yield* makeDaemonEventBus,
        tracker: {
          ...emptyTracker,
          observe: (workspace) =>
            Effect.succeed(
              workspace.config.issueTracker.type === "linear" ? [parked(99, start - 200 * day)] : candidates,
            ),
          readProse: (_workspace, id) =>
            Effect.succeed(RunPlanWorkContextProse.make({ body: `Parked body ${id}`, comments: [] })),
        },
        registry: readOnlyRegistry({ workspaces: [selectedWorkspace, linearWorkspace], failures: [] }),
      });
      const changed = yield* observation.changes.pipe(
        Stream.mapEffect(() => store.admissions),
        Stream.filter((admissions) => admissions.length === 60),
        Stream.take(1),
        Stream.runCollect,
        Effect.forkChild({ startImmediately: true }),
      );

      yield* Effect.yieldNow;
      yield* observation.refresh;
      yield* Deferred.succeed(startSweep, undefined);
      const [admitted = []] = yield* Fiber.join(changed);

      assert.deepStrictEqual(
        admitted.map(({ event }) => (WorkItemRef.guards.Issue(event.key) ? event.key.id : "")),
        Array.from({ length: 60 }, (_, index) => `#${index + 1}`),
      );
      assert.isTrue(admitted.every(({ event }) => Cause.guards.Clock(event.cause)));
      assert.strictEqual(new Set(admitted.map(({ event }) => event.revision)).size, 2);
      assert.strictEqual(new Set(admitted.map(({ lineage }) => lineage.root)).size, 60);
      assert.strictEqual(admitted[0]?.event.workContext?.body, "Parked body #1");
    }).pipe(Effect.scoped),
  );

  it.effect.each([
    { row: "a pending admission", beforeSweep: leaveAdmission, duringSweep: leaveAdmission },
    { row: "a processed admission", beforeSweep: processAdmission, duringSweep: leaveAdmission },
    {
      row: "an admission withdrawn during the sweep",
      beforeSweep: leaveAdmission,
      duringSweep: withdrawAdmission,
    },
  ])("sweeps a parked pull request with the Work context of $row", ({ beforeSweep, duringSweep }) =>
    Effect.gen(function* () {
      const start = Date.UTC(2026, 0, 1);
      yield* TestClock.setTime(start);
      const sweepDocument = yield* gatedSweepDocument("workflow");
      const pullRequestKey = WorkItemRef.cases.PullRequest.make({
        workspace: selectedWorkspaceId,
        number: 7,
      });
      const pullRequest = { author: "owner", headRef: "feature", closingIssueNumbers: [] };
      const store = yield* makeMemoryTriggerObservationStore;
      const workContext = RunPlanWorkContextProse.make({ body: "Parked pull request", comments: [] });
      const admission = {
        event: {
          ...selectedEvent,
          key: pullRequestKey,
          entry: yield* Schema.decodeEffect(WorkflowCatalogKey)("github.pull-request-checks-failed"),
          revision: "pull-7",
          atMillis: start - 60 * 86_400_000,
          pullRequest,
          workContext,
        },
        subscription,
        lineage: { ...lineage, root: yield* Schema.decodeEffect(LineageId)(keyOf(pullRequestKey)) },
      } satisfies TriggerAdmission;
      yield* store.putAll([admission]);
      yield* beforeSweep(store, admission);
      const parked = yield* parkedCoordination(start - 60 * 86_400_000);
      const observation = yield* observationWith({
        workflows: workflowService(yield* Ref.make(record(true, sweepDocument))),
        coordination: {
          ...parked,
          read: (ref) => parked.read(ref).pipe(Effect.tap(duringSweep(store, admission))),
        },
        sources: [clockSource],
        store,
        bus: yield* makeDaemonEventBus,
        tracker: {
          ...(yield* makeEmptyIssueTracker),
          observe: () => Effect.succeed([selectedTrackerItem]),
        },
        registry: readOnlyRegistry({ workspaces: [selectedWorkspace], failures: [] }),
      });
      const changed = yield* observation.changes.pipe(
        Stream.mapEffect(() => store.admissions),
        Stream.map((admissions) => admissions.filter(({ event }) => Cause.guards.Clock(event.cause))),
        Stream.filter((swept) => swept.length > 0),
        Stream.take(1),
        Stream.runCollect,
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      yield* observation.refresh;
      yield* TestClock.adjust("1 minute");
      const settled = yield* Fiber.join(changed).pipe(
        Effect.timeoutOption("10 seconds"),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* TestClock.adjust("10 seconds");
      const [[swept] = []] = Option.getOrElse(yield* Fiber.join(settled), () => []);

      assert.deepStrictEqual(swept?.event.key, pullRequestKey);
      assert.deepStrictEqual(swept?.event.pullRequest, pullRequest);
      assert.deepStrictEqual(swept?.event.workContext, workContext);
    }).pipe(Effect.scoped),
  );

  it.effect("sweeps a parked Issue by the assignees its tracker read named", () =>
    Effect.gen(function* () {
      const start = Date.UTC(2026, 0, 1);
      const idleSince = start - 60 * 86_400_000;
      yield* TestClock.setTime(start);
      const sweepDocument = yield* gatedSweepDocument("trackers");
      const teammateItem = {
        ...selectedTrackerItem,
        id: yield* Schema.decodeEffect(WorkItemId)("#2"),
        assignees: ["teammate"],
        lastTouchedAtMillis: idleSince,
      } satisfies TrackerItem;
      const ownedItem = { ...selectedTrackerItem, lastTouchedAtMillis: idleSince } satisfies TrackerItem;
      const parked = yield* parkedCoordination(idleSince);
      const observation = yield* observationWith({
        workflows: workflowService(yield* Ref.make(record(true, sweepDocument))),
        coordination: parked,
        sources: [clockSource],
        store: yield* makeMemoryTriggerObservationStore,
        bus: yield* makeDaemonEventBus,
        tracker: {
          ...(yield* makeEmptyIssueTracker),
          observe: () => Effect.succeed([teammateItem, ownedItem]),
          readProse: () =>
            Effect.succeed(RunPlanWorkContextProse.make({ body: "Parked body", comments: [] })),
          assignees: () =>
            Effect.fail(
              new IssueTrackerError({
                reason: "rate-limited",
                retryable: true,
                message: "rate limit exceeded",
              }),
            ),
        },
        registry: readOnlyRegistry({ workspaces: [selectedWorkspace], failures: [] }),
      });
      yield* Effect.yieldNow;
      yield* observation.refresh;
      yield* TestClock.adjust("1 minute");

      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event }) => ({ key: event.key, assignees: event.assignees })),
        [
          {
            key: WorkItemRef.cases.Issue.make({ workspace: selectedWorkspaceId, id: ownedItem.id }),
            assignees: ["owner"],
          },
        ],
      );
    }).pipe(Effect.scoped),
  );
});
