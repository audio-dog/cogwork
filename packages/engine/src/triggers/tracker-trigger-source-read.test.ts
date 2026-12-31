import {
  Cause,
  RunPlanWorkContextComment,
  RunPlanWorkContextProse,
  WorkItemId,
  WorkItemRef,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { TrackerComment } from "../issue-tracker/issue-tracker";
import {
  firstIssueId,
  issueHasLabelKey,
  issueNotBlockedKey,
  item,
  sourceOf,
  subscription,
  tracker,
  workspaceId,
} from "./tracker-trigger-source-fixtures";
import { ItemRead, type TriggerEvent, type TriggerSource, type TriggerSubscription } from "./trigger-source";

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

const firstIssueEvent: TriggerEvent = {
  key: WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
  revision: "label:needs-triage:1500",
  cause: Cause.cases.Unknown.make({}),
  atMillis: 1_500,
  entry: issueHasLabelKey,
  workspace: workspaceId,
};

const thirdIssueEvent: TriggerEvent = {
  ...firstIssueEvent,
  key: WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: WorkItemId.make("#3") }),
};

const readItemOf = (source: TriggerSource, selected: TriggerSubscription, event = firstIssueEvent) =>
  source.readItem?.(event, selected) ?? Effect.die("the source has no read of one item");

describe("Tracker Trigger source read of one item", () => {
  it.effect(
    "leaves a provider comment that fails the Work Context checks to the decode of the admitted event",
    () =>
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
          readItem: () => Effect.succeed(item(1)),
          readTriggerProse: () => Effect.succeed({ body: "Body", comments: [untrimmed] }),
        });
        const read = yield* readItemOf(source, subscription(issueHasLabelKey, "labelled"));

        assert.strictEqual(
          ItemRead.$is("Current")(read) ? read.workContext.comments[0]?.author : undefined,
          " maintainer ",
        );
      }),
  );

  it.effect("reads no prose on a poll that observes only a label condition", () =>
    Effect.gen(function* () {
      const proseReads = yield* Ref.make(0);
      const labelled = tracker({ labelled: [item(1)] });
      const source = sourceOf("github", {
        ...labelled,
        readTriggerProse: () =>
          Ref.update(proseReads, (count) => count + 1).pipe(Effect.andThen(labelled.readTriggerProse())),
      });
      yield* source
        .observe([subscription(issueHasLabelKey, "labelled")])
        .pipe(Stream.take(1), Stream.runDrain);

      assert.strictEqual(yield* Ref.get(proseReads), 0);
    }),
  );

  it.effect("reads an item's prose and filter verdicts at the read before the Claim", () =>
    Effect.gen(function* () {
      const unlisted = tracker({});
      const source = sourceOf("github", {
        ...unlisted,
        readItem: () => Effect.succeed(item(1, { openBlockers: 1, openBlockerIds: ["#9"] })),
      });
      const labelled = subscription(issueHasLabelKey, "labelled");
      const read = yield* readItemOf(source, { ...labelled, filters: [issueNotBlockedKey] });

      assert.deepStrictEqual(
        read,
        ItemRead.Current({
          filters: [{ filter: issueNotBlockedKey, holds: false, reason: "blocked by #9" }],
          workContext,
        }),
      );
    }),
  );

  it.effect(
    "reports an issue again when a read of it showed a filter failing that the next poll shows holding",
    () =>
      Effect.gen(function* () {
        const unlisted = tracker({ labelled: [item(3)] });
        const source = sourceOf("github", {
          ...unlisted,
          readItem: () => Effect.succeed(item(3, { openBlockers: 1 })),
        });
        const labelledSubscription = subscription(issueHasLabelKey, "labelled");
        const filtered = { ...labelledSubscription, filters: [issueNotBlockedKey] };
        const emitted = yield* Ref.make(0);
        const observing = yield* source.observe([filtered]).pipe(
          Stream.runForEach(() => Ref.update(emitted, (count) => count + 1)),
          Effect.forkChild({ startImmediately: true }),
        );
        yield* Effect.yieldNow;
        const firstPoll = yield* Ref.getAndSet(emitted, 0);
        yield* readItemOf(source, filtered, thirdIssueEvent);
        yield* TestClock.adjust("60 seconds");
        const nextPoll = yield* Ref.get(emitted);
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual([firstPoll, nextPoll], [1, 1]);
      }),
  );
});
