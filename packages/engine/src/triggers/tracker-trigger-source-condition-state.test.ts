import { WorkflowCatalogKey } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError, type TrackerTriggerRead } from "../issue-tracker/issue-tracker";
import { LogProbe } from "../testing/log-probe";
import {
  issueHasLabelKey,
  issueNotBlockedKey,
  subscription,
  item,
  repository,
  repositoryRead,
  sourceOf,
  tracker,
} from "./tracker-trigger-source-fixtures";
import { ConditionState, isConditionState, type TriggerEvent } from "./trigger-source";

const revisionsOf = (report: ConditionState | TriggerEvent) =>
  isConditionState(report) ? report.conditions.map(({ revision }) => revision) : [report.revision];

describe("reports an issue's Condition state only when it changes", () => {
  const failedRead: TrackerTriggerRead = {
    targets: [],
    failures: [
      {
        target: repository,
        error: new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 502" }),
      },
    ],
  };

  const labelKeyOf = {
    github: issueHasLabelKey,
    linear: WorkflowCatalogKey.make("linear.issue-has-label"),
  };
  const notBlockedKeyOf = {
    github: issueNotBlockedKey,
    linear: WorkflowCatalogKey.make("linear.issue-not-blocked"),
  };

  const reportsPerPoll = Effect.fn("TrackerTriggerSourceTest.reportsPerPoll")(function* (
    polls: ReadonlyArray<TrackerTriggerRead>,
    labelAppliedAtPerPoll: ReadonlyArray<number | null> = polls.map(() => 3),
    system: "github" | "linear" = "github",
  ) {
    const pollIndex = yield* Ref.make(0);
    const unlisted = tracker({});
    const source = sourceOf(system, {
      ...unlisted,
      openItemsWithLabel: () =>
        Ref.modify(pollIndex, (index) => [polls[index] ?? repositoryRead([]), index + 1]),
      labelAppliedAt: () =>
        Effect.map(Ref.get(pollIndex), (index) => labelAppliedAtPerPoll[index - 1] ?? null),
    });
    const unblockedLabel = subscription(labelKeyOf[system], "labelled");
    const emitted = yield* Ref.make<ReadonlyArray<ConditionState | TriggerEvent>>([]);
    const observing = yield* source.observe([{ ...unblockedLabel, filters: [notBlockedKeyOf[system]] }]).pipe(
      Stream.runForEach((report) => Ref.update(emitted, (reports) => [...reports, report])),
      Effect.forkChild({ startImmediately: true }),
    );
    const perPoll = yield* Effect.forEach(
      polls,
      (_, poll) =>
        (poll === 0 ? Effect.yieldNow : TestClock.adjust("60 seconds")).pipe(
          Effect.andThen(Ref.getAndSet(emitted, [])),
        ),
      { concurrency: 1 },
    );
    yield* Fiber.interrupt(observing);
    return perPoll.map((reports) =>
      reports.map((report) => ({
        revisions: revisionsOf(report),
        unblocked: isConditionState(report) && report.filters.every(({ holds }) => holds),
      })),
    );
  });

  const labelled = { revisions: ["label:needs-triage:3"], unblocked: true };

  it.effect("reports nothing on a poll in which no labelled issue changed", () =>
    Effect.gen(function* () {
      const perPoll = yield* reportsPerPoll([repositoryRead([item(3)]), repositoryRead([item(3)])]);

      assert.deepStrictEqual(perPoll, [[labelled], []]);
    }),
  );

  it.effect("reports an issue once, on the first poll that reads its last blocker closed", () =>
    Effect.gen(function* () {
      const blocked = repositoryRead([item(3, { openBlockers: 1 })]);
      const unblocked = repositoryRead([item(3)]);
      const perPoll = yield* reportsPerPoll([blocked, blocked, unblocked, unblocked]);

      assert.deepStrictEqual(perPoll, [[{ ...labelled, unblocked: false }], [], [labelled], []]);
    }),
  );

  it.effect.each([
    { case: "the issue leaves the labelled list", next: repositoryRead([]) },
    { case: "the issue is listed closed", next: repositoryRead([item(3, { open: false })]) },
  ])("reports that the condition no longer holds when $case", ({ next }) =>
    Effect.gen(function* () {
      const perPoll = yield* reportsPerPoll([repositoryRead([item(3)]), next]);

      assert.deepStrictEqual(perPoll, [[labelled], [{ revisions: [], unblocked: true }]]);
    }),
  );

  it.effect("reports no ended condition when the labelled read fails", () =>
    Effect.gen(function* () {
      const perPoll = yield* reportsPerPoll([repositoryRead([item(3)]), failedRead]);

      assert.deepStrictEqual(perPoll, [[labelled], []]);
    }),
  );

  describe("dates a label condition once for each application of the label", () => {
    const pollStart = 100_000;
    const changing = repositoryRead([item(3, { changedAtMillis: pollStart })]);
    const relabelled = repositoryRead([item(3, { changedAtMillis: pollStart + 60_000 })]);
    const datedAt = (atMillis: number) => ({
      revisions: [`label:needs-triage:${atMillis}`],
      unblocked: true,
    });

    it.effect.each([
      {
        case: "waits for the labeled event of an issue that changed within the grace",
        polls: [changing, changing],
        appliedAt: [null, pollStart],
        expected: [[], [datedAt(pollStart)]],
      },
      {
        case: "starts nothing on GitHub for a label with no event, because no person is known to have added it",
        polls: [changing, changing, changing],
        appliedAt: [null, null, null],
        expected: [[], [], []],
      },
      {
        case: "dates a Linear label that no event dates with the creation time once the issue settles",
        system: "linear" as const,
        polls: [changing, changing, changing],
        appliedAt: [null, null, null],
        expected: [[], [labelled], []],
      },
      {
        case: "keeps the reported condition while a new application of the label is undated",
        polls: [changing, relabelled, relabelled],
        appliedAt: [pollStart, null, pollStart + 60_000],
        expected: [[datedAt(pollStart)], [], [datedAt(pollStart + 60_000)]],
      },
    ])("$case", ({ polls, appliedAt, expected, system }) =>
      Effect.gen(function* () {
        yield* TestClock.setTime(pollStart);
        const perPoll = yield* reportsPerPoll(polls, appliedAt, system);

        assert.deepStrictEqual(perPoll, expected);
      }),
    );

    it.effect("warns one time about a label that starts no Run", () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(pollStart);
        yield* reportsPerPoll([changing, changing, changing], [null, null, null]);

        const logs = yield* (yield* LogProbe).entries;
        const warnings = logs.filter(({ message }) => String(message).includes("a label starts no Run"));
        assert.lengthOf(warnings, 1);
      }).pipe(Effect.provide(LogProbe.captureLayer)),
    );
  });
});
