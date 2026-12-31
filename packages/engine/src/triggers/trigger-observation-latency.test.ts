import { keyOf, WorkItemId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { readOnlyRegistry, WorkspaceRegistry } from "../projects/registry-service";
import { layerMemory as runLedgerLayer } from "../run-ledger-fixtures";
import { make as makeScheduler } from "../scheduler";
import { WorkflowRun } from "../workflow-run";
import { trackerTriggerEntries } from "./tracker-trigger-source";
import { TriggerObservation } from "./trigger-observation";
import type { TriggerAdmission } from "./trigger-observation-admission";
import {
  conditionStateOf,
  issueHasLabelKey,
  labelledIssueEvent,
  makeWorkspaceObservation,
  notBlockedLabelDocument,
  notBlockedVerdict,
  selectedWorkspace,
} from "./trigger-observation-fixtures";

const openItems = 10_000;
const startTarget = Duration.seconds(5);

const recordStart =
  (starts: Queue.Queue<string>) =>
  (admission: TriggerAdmission, runStarted: Effect.Effect<void> = Effect.void) =>
    Queue.offer(starts, keyOf(admission.event.key)).pipe(
      Effect.andThen(runStarted),
      Effect.as("completed" as const),
    );

const issueEvent = (index: number) => labelledIssueEvent(WorkItemId.make(`#${index}`), 1_000 + index);

describe("Trigger observation latency", () => {
  it.effect(
    "starts a Run within the target after one Condition state change among 10,000 open items",
    () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(1_000);
        const { observation, scripted } = yield* makeWorkspaceObservation({
          document: yield* notBlockedLabelDocument(issueHasLabelKey),
          source: { id: "github", entries: trackerTriggerEntries("github") },
        });
        const allWaiting = yield* observation.changes.pipe(
          Stream.mapEffect(() => observation.queue),
          Stream.filter(({ waiting }) => waiting.length === openItems),
          Stream.take(1),
          Stream.runDrain,
          Effect.forkChild({ startImmediately: true }),
        );
        yield* Effect.forEach(
          Array.from({ length: openItems }, (_, index) => index + 1),
          (index) => scripted.emit(conditionStateOf(issueEvent(index), notBlockedVerdict(false, "blocked"))),
          { concurrency: 1, discard: true },
        );
        yield* Fiber.join(allWaiting);

        const starts = yield* Queue.unbounded<string>();
        const unavailableRun = WorkflowRun.defaultValue();
        const scheduler = yield* makeScheduler({
          globalLimit: 1,
          perWorkspaceLimit: 1,
          dailyBudget: 10,
        }).pipe(
          Effect.provideService(TriggerObservation, observation),
          Effect.provideService(
            WorkspaceRegistry,
            readOnlyRegistry({ workspaces: [selectedWorkspace], failures: [] }),
          ),
          Effect.provideService(WorkflowRun, { ...unavailableRun, execute: recordStart(starts) }),
        );
        const dispatched = yield* Queue.unbounded<void>();
        yield* scheduler.dispatchOnChange(Queue.offer(dispatched, undefined)).pipe(Effect.forkScoped);
        yield* Queue.take(dispatched);

        const unblocked = issueEvent(openItems / 2);
        yield* scripted.emit(conditionStateOf(unblocked, notBlockedVerdict(true)));
        yield* TestClock.adjust(startTarget);

        assert.deepStrictEqual(
          yield* Queue.take(starts).pipe(Effect.timeoutOption("10 seconds"), TestClock.withLive),
          Option.some(keyOf(unblocked.key)),
        );
      }).pipe(Effect.scoped, Effect.provide(runLedgerLayer)),
    { timeout: 60_000 },
  );
});
