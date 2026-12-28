import { keyOf, type WorkItemId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { WorkspaceIssueTrackerBinding } from "../projector";
import {
  comment,
  issueHasLabelKey,
  issueNotBlockedKey,
  item,
  newCommentKey,
  sourceOf,
  subscription,
  tracker,
} from "./tracker-trigger-source-fixtures";
import {
  type ConditionState,
  isConditionState,
  type TriggerEvent,
  type TriggerSource,
  type TriggerSubscription,
} from "./trigger-source";

const pollStart = 864_000_000;
const changedAtMillis = 800_000_000;
const numbers = Array.from({ length: 120 }, (_, index) => index + 1);
const blocked = numbers.map((number) => item(number, { openBlockers: 1, changedAtMillis }));
const labelledTrigger = subscription(issueHasLabelKey, "labelled");
const labelled = { ...labelledTrigger, filters: [issueNotBlockedKey] };
const commentedTrigger = subscription(newCommentKey, "commented");

const observePolls = Effect.fn("BlockedReadsTest.observePolls")(function* (
  source: TriggerSource,
  subscriptions: ReadonlyArray<TriggerSubscription>,
  polls: number,
) {
  const emitted = yield* Ref.make<ReadonlyArray<ConditionState | TriggerEvent>>([]);
  const observing = yield* source.observe(subscriptions).pipe(
    Stream.runForEach((report) => Ref.update(emitted, (reports) => [...reports, report])),
    Effect.forkChild({ startImmediately: true }),
  );
  const perPoll = yield* Effect.forEach(
    Array.from({ length: polls }, (_, poll) => poll),
    (poll) =>
      (poll === 0 ? Effect.yieldNow : TestClock.adjust("60 seconds")).pipe(
        Effect.andThen(Ref.getAndSet(emitted, [])),
      ),
    { concurrency: 1 },
  );
  yield* Fiber.interrupt(observing);
  return perPoll;
});

const sizes = (perPoll: ReadonlyArray<ReadonlyArray<unknown>>) => perPoll.map(({ length }) => length);

const itemsOf = (reports: ReadonlyArray<ConditionState | TriggerEvent>) =>
  new Set(reports.map(({ key }) => keyOf(key)));

describe("reads the blocked issues of a long list over more than one poll", () => {
  it.effect("reports the unblocked issue on the first poll and each blocked issue once, and ends none", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(pollStart);
      const readAgainEachPoll = numbers.map((number) => item(number, { openBlockers: 1 }));
      const source = sourceOf("github", tracker({ labelled: [...readAgainEachPoll, item(200)] }));
      const perPoll = yield* observePolls(source, [labelled], 4);
      const states = perPoll.flat().filter(isConditionState);
      const unblocked = (perPoll[0] ?? [])
        .filter(isConditionState)
        .filter(({ filters }) => filters.every(({ holds }) => holds));

      assert.deepStrictEqual(
        unblocked.map(({ subject }) => subject?.title),
        ["Issue 200"],
      );
      assert.deepStrictEqual(sizes(perPoll), [51, 50, 20, 0]);
      assert.strictEqual(itemsOf(states).size, 121);
      assert.isTrue(states.every(({ conditions }) => conditions.length > 0));
    }),
  );

  it.effect("reports a new comment on each blocked issue when the Trigger catches up at most 0 days", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(pollStart);
      const base = tracker({ changed: blocked });
      const source = sourceOf("github", {
        ...base,
        readTriggerProse: () =>
          Effect.succeed({ body: "Body", comments: [comment("7", pollStart - 1_000, true)] }),
      });
      const parameters = [...commentedTrigger.parameters, { id: "catch-up-at-most", value: "0" }];
      const perPoll = yield* observePolls(source, [{ ...commentedTrigger, parameters }], 3);

      assert.strictEqual(itemsOf(perPoll.flat()).size, blocked.length);
    }),
  );

  it.effect("sends each state again to a new observation, also when it reads the issue on a later poll", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(pollStart);
      const edited = blocked.map((issue) => ({ ...issue, changedAtMillis: changedAtMillis + 1_000 }));
      const lists = yield* Ref.make(blocked);
      const base = tracker({});
      const source = sourceOf("github", {
        ...base,
        openItemsWithLabel: (workspace: WorkspaceIssueTrackerBinding, label: string) =>
          Effect.flatMap(Ref.get(lists), (items) =>
            tracker({ labelled: items }).openItemsWithLabel(workspace, label),
          ),
      });
      yield* observePolls(source, [labelled], 3);
      yield* Ref.set(lists, edited);
      const perPoll = yield* observePolls(source, [labelled], 4);

      assert.deepStrictEqual(sizes(perPoll), [50, 50, 20, 0]);
      assert.strictEqual(itemsOf(perPoll.flat()).size, blocked.length);
    }),
  );

  it.effect("reads a label that a new Trigger names for at most 50 blocked issues on one poll", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(pollStart);
      const labelReads = yield* Ref.make(0);
      const twoLabels = blocked.map((issue) => ({ ...issue, labels: ["needs-triage", "ready"] }));
      const base = tracker({ labelled: twoLabels });
      const source = sourceOf("github", {
        ...base,
        labelAppliedAt: (workspace: WorkspaceIssueTrackerBinding, id: WorkItemId) =>
          Effect.andThen(
            Ref.update(labelReads, (reads) => reads + 1),
            base.labelAppliedAt(workspace, id),
          ),
      });
      yield* observePolls(source, [labelled], 3);
      yield* Ref.set(labelReads, 0);
      const ready = { ...labelled, parameters: [{ id: "label", value: "ready" }] };
      yield* observePolls(source, [labelled, ready], 1);

      assert.strictEqual(yield* Ref.get(labelReads), 50);
    }),
  );
});
