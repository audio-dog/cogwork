import {
  Cause,
  keyOf,
  LineageId,
  RunId,
  RunPlanWorkContextComment,
  RunPlanWorkContextProse,
  WorkflowActionOrigin,
  WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Predicate from "effect/Predicate";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError, type TrackerTriggerRead } from "./issue-tracker";
import { trackerTriggerSourceOf } from "./tracker-trigger-source";
import {
  workspaceId,
  registryState,
  workflow,
  issueHasLabelKey,
  newCommentKey,
  linearNewCommentKey,
  issueNotBlockedKey,
  firstIssueId,
  unchangedIssueId,
  comment,
  commentedTrigger,
  label,
  subscription,
  item,
  repository,
  repositoryRead,
  tracker,
} from "./tracker-trigger-source-fixtures";
import { ConditionState, type SourceReport, type TriggerEvent } from "./trigger-source";
import type { WorkflowArtifactStoreService } from "./workflow-artifact-store";

const workContext = RunPlanWorkContextProse.make({
  body: "Body",
  comments: [
    RunPlanWorkContextComment.make({
      author: "maintainer",
      authorAssociation: "MEMBER",
      body: "1",
      createdAtMillis: 900,
    }),
    RunPlanWorkContextComment.make({
      author: "maintainer",
      authorAssociation: "MEMBER",
      body: "2",
      createdAtMillis: 2_000,
    }),
    RunPlanWorkContextComment.make({
      author: "outside-user",
      authorAssociation: "NONE",
      body: "5",
      createdAtMillis: 1_600,
    }),
  ],
});

const conditionsOf = (report: SourceReport | undefined) =>
  Predicate.isTagged(report, "ConditionState") ? report.conditions : [];

const revisionsOf = (report: SourceReport) =>
  Predicate.isTagged(report, "ConditionState")
    ? report.conditions.map(({ revision }) => revision)
    : [report.revision];

describe("Tracker Trigger source", () => {
  it.effect(
    "emits a label condition and person comments after the cutoff, reading only its system's workspaces",
    () => {
      const read: Array<WorkspaceId> = [];
      const source = trackerTriggerSourceOf(
        "github",
        tracker({
          changed: [item(2, { open: false }), item(1)],
          read: (workspace) => read.push(workspace.config.id),
        }),
        Effect.succeed(registryState),
        null,
      );
      return Effect.gen(function* () {
        const events = yield* source
          .observe([subscription(issueHasLabelKey, "labelled"), subscription(newCommentKey, "commented")])
          .pipe(Stream.take(2), Stream.runCollect);
        const described = {
          key: WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
          workspace: workspaceId,
          priority: "high",
          subject: { title: "Issue 1", url: "https://github.com/acme/example/issues/1" },
          workContext,
          assignees: [],
        } as const;

        assert.deepStrictEqual(
          [...events],
          [
            ConditionState.make({
              ...described,
              conditions: [
                {
                  entry: issueHasLabelKey,
                  parameters: label,
                  revision: "label:needs-triage:1500",
                  cause: Cause.cases.Unknown.make({}),
                  atMillis: 1_500,
                },
              ],
              filters: [{ filter: issueNotBlockedKey, holds: true, reason: null }],
            }),
            {
              ...described,
              parameters: label,
              passes: [issueNotBlockedKey],
              failureReasons: [],
              revision: "comment:2:label:needs-triage",
              cause: Cause.cases.Person.make({}),
              atMillis: 2_000,
              entry: newCommentKey,
              target: { workflow, trigger: commentedTrigger },
            },
          ],
        );
        assert.deepStrictEqual(read, [workspaceId]);
      });
    },
  );

  it.effect("names the Cogwork write in an item's origin record as the label event's cause", () => {
    const lineage = { root: LineageId.make("issue:root"), parent: null, hop: 4 } as const;
    const origin = WorkflowActionOrigin.make({
      item: keyOf(WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId })),
      workflow,
      attempt: RunId.make("creating-run"),
      writeKey: "create-issue",
      lineage,
    });
    const artifacts = {
      record: () => Effect.die("unused"),
      all: Effect.die("unused"),
      byLineage: () => Effect.die("unused"),
      origin: () => Effect.succeed(origin),
    } satisfies WorkflowArtifactStoreService;
    const source = trackerTriggerSourceOf(
      "github",
      tracker({ labelled: [item(1)] }),
      Effect.succeed(registryState),
      artifacts,
    );
    return Effect.gen(function* () {
      const [state] = yield* source
        .observe([subscription(issueHasLabelKey, "labelled")])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(
        conditionsOf(state).map(({ cause }) => cause),
        [Cause.cases.Cogwork.make({ origin: origin.item, lineage })],
      );
    });
  });

  it.effect(
    "leaves a provider comment that fails the Work Context checks to the Trigger event decode",
    () => {
      const untrimmed = { ...comment("1", 900, true), author: " maintainer " };
      const source = trackerTriggerSourceOf(
        "github",
        {
          ...tracker({ labelled: [item(1)] }),
          readTriggerProse: () => Effect.succeed({ body: "Body", comments: [untrimmed] }),
        },
        Effect.succeed(registryState),
        null,
      );
      return Effect.gen(function* () {
        const [event] = yield* source
          .observe([subscription(issueHasLabelKey, "labelled")])
          .pipe(Stream.take(1), Stream.runCollect);

        assert.strictEqual(event?.workContext?.comments[0]?.author, " maintainer ");
      });
    },
  );

  it.effect(
    "reads open items with a filtered Trigger's label, so an unblocked item that did not change is seen",
    () => {
      const source = trackerTriggerSourceOf(
        "github",
        tracker({ labelled: [item(3), item(4, { labels: ["other"] })] }),
        Effect.succeed(registryState),
        null,
      );
      const filtered = { ...subscription(newCommentKey, "unblocked"), filters: [issueNotBlockedKey] };
      return Effect.gen(function* () {
        const admitted: Array<TriggerEvent["key"]> = [];
        const observing = yield* source.observe([filtered]).pipe(
          Stream.runForEach(({ key }) => Effect.sync(() => admitted.push(key))),
          Effect.forkChild({ startImmediately: true }),
        );
        yield* Effect.yieldNow;
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(admitted, [
          WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: unchangedIssueId }),
        ]);
      });
    },
  );

  it.effect("emits an open item that has a condition label at start, with no modified-since read", () => {
    const changedReads: Array<number> = [];
    const source = trackerTriggerSourceOf(
      "github",
      tracker({ labelled: [item(3)], read: (_workspace, since) => changedReads.push(since) }),
      Effect.succeed(registryState),
      null,
    );
    return Effect.gen(function* () {
      const admitted: Array<TriggerEvent["key"]> = [];
      const observing = yield* source.observe([subscription(issueHasLabelKey, "labelled")]).pipe(
        Stream.runForEach(({ key }) => Effect.sync(() => admitted.push(key))),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(admitted, [
        WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: unchangedIssueId }),
      ]);
      assert.deepStrictEqual(changedReads, []);
    });
  });

  it.effect("starts the first modified-since read at the earliest catch-up cutoff, less the grace", () => {
    const changedReads: Array<number> = [];
    const source = trackerTriggerSourceOf(
      "github",
      tracker({ read: (_workspace, since) => changedReads.push(since) }),
      Effect.succeed(registryState),
      null,
    );
    const catchUpDays = (trigger: string, days: string) => ({
      ...subscription(newCommentKey, trigger),
      parameters: [...label, { id: "catch-up-at-most", value: days }],
    });
    return Effect.gen(function* () {
      yield* TestClock.setTime(864_000_000);
      const observing = yield* source
        .observe([catchUpDays("one-day", "1"), catchUpDays("three-days", "3")])
        .pipe(Stream.runDrain, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(changedReads, [604_770_000]);
    });
  });

  it.effect("restarts after a failed read from the cursor of the last successful read", () => {
    const changedReads: Array<number> = [];
    const source = trackerTriggerSourceOf(
      "github",
      {
        ...tracker({}),
        openItemsChangedSince: (_workspace, sinceMillisFor) => {
          changedReads.push(sinceMillisFor(repository));
          return changedReads.length === 2
            ? Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 502" }))
            : Effect.succeed(repositoryRead([]));
        },
      },
      Effect.succeed(registryState),
      null,
    );
    const commented = [subscription(newCommentKey, "commented")];
    return Effect.gen(function* () {
      yield* TestClock.setTime(864_000_000);
      const failing = yield* source
        .observe(commented)
        .pipe(Stream.runDrain, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      yield* Fiber.await(failing);
      const restarted = yield* source
        .observe(commented)
        .pipe(Stream.runDrain, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(restarted);

      assert.deepStrictEqual(changedReads, [259_170_000, 863_970_000, 863_970_000]);
    });
  });

  it.effect("bounds the first read of a Workspace that a restart gives its first subscription", () => {
    const changedReads: Array<number> = [];
    const source = trackerTriggerSourceOf(
      "github",
      tracker({ read: (_workspace, since) => changedReads.push(since) }),
      Effect.succeed(registryState),
      null,
    );
    const commented = subscription(newCommentKey, "commented");
    return Effect.gen(function* () {
      yield* TestClock.setTime(864_000_000);
      const unselected = yield* source
        .observe([{ ...commented, workspaces: [] }])
        .pipe(Stream.runDrain, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(unselected);
      const selected = yield* source
        .observe([commented])
        .pipe(Stream.runDrain, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(selected);

      assert.deepStrictEqual(changedReads, [259_170_000]);
    });
  });

  it.effect("emits again the events of a batch that a restart interrupted", () => {
    const changedReads: Array<number> = [];
    const source = trackerTriggerSourceOf(
      "github",
      {
        ...tracker({}),
        openItemsChangedSince: (_workspace, sinceMillisFor) => {
          changedReads.push(sinceMillisFor(repository));
          return Effect.succeed(repositoryRead(changedReads.length === 1 ? [item(1)] : []));
        },
      },
      Effect.succeed(registryState),
      null,
    );
    const subscriptions = [
      subscription(issueHasLabelKey, "labelled"),
      subscription(newCommentKey, "commented"),
    ];
    return Effect.gen(function* () {
      yield* source.observe(subscriptions).pipe(Stream.take(1), Stream.runDrain);
      const emitted: Array<string> = [];
      const restarted = yield* source.observe(subscriptions).pipe(
        Stream.runForEach((report) => Effect.sync(() => emitted.push(...revisionsOf(report)))),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(restarted);

      assert.deepStrictEqual(emitted, ["label:needs-triage:1500", "comment:2:label:needs-triage"]);
    });
  });

  it.effect("advances the cursor of each team that reads and keeps the cursor of a team that fails", () => {
    const changedReads: Array<Record<string, number>> = [];
    const source = trackerTriggerSourceOf(
      "linear",
      {
        ...tracker({}),
        openItemsChangedSince: (_workspace, sinceMillisFor) => {
          changedReads.push({ AUD: sinceMillisFor("AUD"), PLAT: sinceMillisFor("PLAT") });
          return Effect.succeed({
            targets: [{ target: "AUD", items: [] }],
            failures: [
              {
                target: "PLAT",
                error: new IssueTrackerError({
                  reason: "unavailable",
                  message: "Linear team not found: PLAT",
                }),
              },
            ],
          });
        },
      },
      Effect.succeed(registryState),
      null,
    );
    return Effect.gen(function* () {
      yield* TestClock.setTime(864_000_000);
      const observing = yield* source
        .observe([subscription(linearNewCommentKey, "commented")])
        .pipe(Stream.runDrain, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(changedReads, [
        { AUD: 259_170_000, PLAT: 259_170_000 },
        { AUD: 863_970_000, PLAT: 259_230_000 },
      ]);
    });
  });
});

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

  const reportsPerPoll = Effect.fn("TrackerTriggerSourceTest.reportsPerPoll")(function* (
    polls: ReadonlyArray<TrackerTriggerRead>,
  ) {
    const listed: Array<TrackerTriggerRead> = [];
    const source = trackerTriggerSourceOf(
      "github",
      {
        ...tracker({}),
        openItemsWithLabel: () => {
          const read = polls[listed.length] ?? repositoryRead([]);
          listed.push(read);
          return Effect.succeed(read);
        },
      },
      Effect.succeed(registryState),
      null,
    );
    const emitted: Array<SourceReport> = [];
    const observing = yield* source
      .observe([{ ...subscription(issueHasLabelKey, "labelled"), filters: [issueNotBlockedKey] }])
      .pipe(
        Stream.runForEach((report) => Effect.sync(() => emitted.push(report))),
        Effect.forkChild({ startImmediately: true }),
      );
    const perPoll = yield* Effect.forEach(
      polls,
      (_, poll) =>
        (poll === 0 ? Effect.yieldNow : TestClock.adjust("60 seconds")).pipe(
          Effect.map(() => emitted.splice(0)),
        ),
      { concurrency: 1 },
    );
    yield* Fiber.interrupt(observing);
    return perPoll.map((reports) =>
      reports.map((report) => ({
        revisions: revisionsOf(report),
        unblocked: Predicate.isTagged(report, "ConditionState") && report.filters.every(({ holds }) => holds),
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
});
