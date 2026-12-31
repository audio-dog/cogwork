import {
  Cause,
  keyOf,
  LineageId,
  RunId,
  WorkflowActionOrigin,
  WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { WorkflowArtifactStoreService } from "../workflow-artifact-store";
import {
  workspaceId,
  workflow,
  issueHasLabelKey,
  newCommentKey,
  linearNewCommentKey,
  issueNotBlockedKey,
  firstIssueId,
  unchangedIssueId,
  commentedTrigger,
  label,
  subscription,
  item,
  repository,
  repositoryRead,
  sourceOf,
  tracker,
} from "./tracker-trigger-source-fixtures";
import {
  ConditionState,
  isConditionState,
  type TriggerEvent,
  type TriggerSubscription,
} from "./trigger-source";

const revisionsOf = (report: ConditionState | TriggerEvent) =>
  isConditionState(report) ? report.conditions.map(({ revision }) => revision) : [report.revision];

describe("Tracker Trigger source", () => {
  it("lists Issue is not blocked and Blockers have open pull requests as filters for each issue tracker", () => {
    const filtersOf = (system: "github" | "linear") =>
      sourceOf(system, tracker({})).filters?.map(({ key, name }) => [key, name]);

    assert.deepStrictEqual(
      [filtersOf("github"), filtersOf("linear")],
      [
        [
          ["github.issue-not-blocked", "Issue is not blocked"],
          ["github.blockers-have-open-pull-requests", "Blockers have open pull requests"],
        ],
        [
          ["linear.issue-not-blocked", "Issue is not blocked"],
          ["linear.blockers-have-open-pull-requests", "Blockers have open pull requests"],
        ],
      ],
    );
  });

  it.effect(
    "emits a label condition and person comments after the cutoff, reading only its system's workspaces",
    () =>
      Effect.gen(function* () {
        const read: Array<WorkspaceId> = [];
        const source = sourceOf(
          "github",
          tracker({
            changed: [item(2, { open: false }), item(1)],
            read: (workspace) => read.push(workspace.config.id),
          }),
        );
        const events = yield* source
          .observe([subscription(issueHasLabelKey, "labelled"), subscription(newCommentKey, "commented")])
          .pipe(Stream.take(2), Stream.runCollect);
        const described = {
          key: WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
          workspace: workspaceId,
          priority: "high",
          subject: { title: "Issue 1", url: "https://github.com/acme/example/issues/1" },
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
      }),
  );

  it.effect("names the Cogwork write in an item's origin record as the label event's cause", () =>
    Effect.gen(function* () {
      const lineage = { root: LineageId.make("issue:root"), parent: null, hop: 4 } as const;
      const originItem = keyOf(WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }));
      const artifacts = {
        record: () => Effect.die("unused"),
        all: Effect.die("unused"),
        byLineage: () => Effect.die("unused"),
        origin: () =>
          Effect.succeed(
            WorkflowActionOrigin.make({
              item: originItem,
              workflow,
              attempt: RunId.make("creating-run"),
              writeKey: "create-issue",
              lineage,
            }),
          ),
        removePublications: () => Effect.die("unused"),
      } satisfies WorkflowArtifactStoreService;
      const source = sourceOf("github", tracker({ labelled: [item(1)] }), artifacts);
      const states = yield* source
        .observe([subscription(issueHasLabelKey, "labelled")])
        .pipe(Stream.take(1), Stream.filter(isConditionState), Stream.runCollect);

      assert.deepStrictEqual(
        states.flatMap(({ conditions }) => conditions.map(({ cause }) => cause)),
        [Cause.cases.Cogwork.make({ origin: originItem, lineage })],
      );
    }),
  );

  it.effect(
    "reads open items with a filtered Trigger's label, so an unblocked item that did not change is seen",
    () =>
      Effect.gen(function* () {
        const source = sourceOf("github", tracker({ labelled: [item(3), item(4, { labels: ["other"] })] }));
        const unblocked = subscription(newCommentKey, "unblocked");
        const admitted = yield* Ref.make<ReadonlyArray<TriggerEvent["key"]>>([]);
        const observing = yield* source.observe([{ ...unblocked, filters: [issueNotBlockedKey] }]).pipe(
          Stream.runForEach(({ key }) => Ref.update(admitted, (keys) => [...keys, key])),
          Effect.forkChild({ startImmediately: true }),
        );
        yield* Effect.yieldNow;
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(yield* Ref.get(admitted), [
          WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: unchangedIssueId }),
        ]);
      }),
  );

  it.effect("emits an open item that has a condition label at start, with no modified-since read", () =>
    Effect.gen(function* () {
      const changedReads: Array<number> = [];
      const source = sourceOf(
        "github",
        tracker({ labelled: [item(3)], read: (_workspace, since) => changedReads.push(since) }),
      );
      const admitted = yield* Ref.make<ReadonlyArray<TriggerEvent["key"]>>([]);
      const observing = yield* source.observe([subscription(issueHasLabelKey, "labelled")]).pipe(
        Stream.runForEach(({ key }) => Ref.update(admitted, (keys) => [...keys, key])),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(yield* Ref.get(admitted), [
        WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: unchangedIssueId }),
      ]);
      assert.deepStrictEqual(changedReads, []);
    }),
  );

  it.effect("starts the first modified-since read at the earliest catch-up cutoff, less the grace", () =>
    Effect.gen(function* () {
      const changedReads: Array<number> = [];
      const source = sourceOf("github", tracker({ read: (_workspace, since) => changedReads.push(since) }));
      const catchUpDays = (trigger: string, days: string) => {
        const commented = subscription(newCommentKey, trigger);
        return { ...commented, parameters: [...label, { id: "catch-up-at-most", value: days }] };
      };
      yield* TestClock.setTime(864_000_000);
      const observing = yield* source
        .observe([catchUpDays("one-day", "1"), catchUpDays("three-days", "3")])
        .pipe(Stream.runDrain, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(changedReads, [604_770_000]);
    }),
  );

  it.effect("reads a Workspace again after a failed read from the cursor of its last successful read", () =>
    Effect.gen(function* () {
      const changedReads: Array<number> = [];

      const reads = tracker({});
      const source = sourceOf("github", {
        ...reads,
        openItemsChangedSince: (_workspace, sinceMillisFor) => {
          changedReads.push(sinceMillisFor(repository));
          return changedReads.length === 2
            ? Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 502" }))
            : Effect.succeed(repositoryRead([]));
        },
      });
      yield* TestClock.setTime(864_000_000);
      const observing = yield* source
        .observe([subscription(newCommentKey, "commented")])
        .pipe(Stream.runDrain, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      yield* TestClock.adjust("60 seconds");
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(changedReads, [259_170_000, 863_970_000, 863_970_000]);
    }),
  );

  it.effect(
    "ends the reported Condition state of a Workspace that a restart leaves with no subscription",
    () =>
      Effect.gen(function* () {
        const source = sourceOf("github", tracker({ labelled: [item(1)] }));
        const labelled = subscription(issueHasLabelKey, "labelled");
        const revisionsAfterObserving = Effect.fn("TrackerTriggerSourceTest.revisionsAfterObserving")(
          function* (subscriptions: ReadonlyArray<TriggerSubscription>) {
            const emitted = yield* Ref.make<ReadonlyArray<ReadonlyArray<string>>>([]);
            const observing = yield* source.observe(subscriptions).pipe(
              Stream.runForEach((report) =>
                Ref.update(emitted, (reports) => [...reports, revisionsOf(report)]),
              ),
              Effect.forkChild({ startImmediately: true }),
            );
            yield* Effect.yieldNow;
            yield* Fiber.interrupt(observing);
            return yield* Ref.get(emitted);
          },
        );

        const subscribed = yield* revisionsAfterObserving([labelled]);
        const unsubscribed = yield* revisionsAfterObserving([{ ...labelled, workspaces: [] }]);

        assert.deepStrictEqual([subscribed, unsubscribed], [[["label:needs-triage:1500"]], [[]]]);
      }),
  );

  it.effect("bounds the first read of a Workspace that a restart gives its first subscription", () =>
    Effect.gen(function* () {
      const changedReads: Array<number> = [];
      const source = sourceOf("github", tracker({ read: (_workspace, since) => changedReads.push(since) }));
      const commented = subscription(newCommentKey, "commented");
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
    }),
  );

  it.effect("emits again the events of a batch that a restart interrupted", () =>
    Effect.gen(function* () {
      const changedReads: Array<number> = [];
      const reads = tracker({});
      const source = sourceOf("github", {
        ...reads,
        openItemsChangedSince: (_workspace, sinceMillisFor) => {
          changedReads.push(sinceMillisFor(repository));
          return Effect.succeed(repositoryRead(changedReads.length === 1 ? [item(1)] : []));
        },
      });
      const subscriptions = [
        subscription(issueHasLabelKey, "labelled"),
        subscription(newCommentKey, "commented"),
      ];
      yield* source.observe(subscriptions).pipe(Stream.take(1), Stream.runDrain);
      const emitted = yield* Ref.make<ReadonlyArray<string>>([]);
      const restarted = yield* source.observe(subscriptions).pipe(
        Stream.runForEach((report) =>
          Ref.update(emitted, (revisions) => [...revisions, ...revisionsOf(report)]),
        ),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(restarted);

      assert.deepStrictEqual(yield* Ref.get(emitted), [
        "label:needs-triage:1500",
        "comment:2:label:needs-triage",
      ]);
    }),
  );

  it.effect("advances the cursor of each team that reads and keeps the cursor of a team that fails", () =>
    Effect.gen(function* () {
      const changedReads: Array<Record<string, number>> = [];
      const reads = tracker({});
      const source = sourceOf("linear", {
        ...reads,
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
      });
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
    }),
  );
});
