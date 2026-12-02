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
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError, type TrackerComment } from "./issue-tracker";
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
  commentedTrigger,
  label,
  subscription,
  item,
  repository,
  repositoryRead,
  tracker,
} from "./tracker-trigger-source-fixtures";
import type { TriggerEvent } from "./trigger-source";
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

const sourceOf = (
  system: Parameters<typeof trackerTriggerSourceOf>[0],
  reads: Parameters<typeof trackerTriggerSourceOf>[1],
  artifacts: WorkflowArtifactStoreService | null = null,
) => trackerTriggerSourceOf(system, reads, Effect.succeed({ ...registryState }), artifacts);

describe("Tracker Trigger source", () => {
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
        const shared = {
          key: WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
          workspace: workspaceId,
          priority: "high",
          parameters: label,
          passes: [issueNotBlockedKey],
          failureReasons: [],
          subject: { title: "Issue 1", url: "https://github.com/acme/example/issues/1" },
          workContext,
          assignees: [],
        };

        assert.deepStrictEqual(
          [...events],
          [
            {
              ...shared,
              revision: "label:needs-triage:1500",
              cause: Cause.cases.Unknown.make({}),
              atMillis: 1_500,
              entry: issueHasLabelKey,
            },
            {
              ...shared,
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
      } satisfies WorkflowArtifactStoreService;
      const source = sourceOf("github", tracker({ labelled: [item(1)] }), artifacts);
      const [event] = yield* source
        .observe([subscription(issueHasLabelKey, "labelled")])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(event?.cause, Cause.cases.Cogwork.make({ origin: originItem, lineage }));
    }),
  );

  it.effect("leaves a provider comment that fails the Work Context checks to the Trigger event decode", () =>
    Effect.gen(function* () {
      const untrimmed: TrackerComment = {
        id: "1",
        author: " maintainer ",
        authorAssociation: "MEMBER",
        authoredByPerson: true,
        body: "1",
        createdAtMillis: 900,
      };
      const labelled = tracker({ labelled: [item(1)] });
      const source = sourceOf("github", {
        ...labelled,
        readTriggerProse: () => Effect.succeed({ body: "Body", comments: [untrimmed] }),
      });
      const [event] = yield* source
        .observe([subscription(issueHasLabelKey, "labelled")])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.strictEqual(event?.workContext?.comments[0]?.author, " maintainer ");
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

  it.effect("restarts after a failed read from the cursor of the last successful read", () =>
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
      const commented = [subscription(newCommentKey, "commented")];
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
        Stream.runForEach(({ revision }) => Ref.update(emitted, (revisions) => [...revisions, revision])),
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
