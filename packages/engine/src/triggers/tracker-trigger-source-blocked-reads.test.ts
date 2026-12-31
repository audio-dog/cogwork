import { keyOf, type WorkItemId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { WorkspaceIssueTrackerBinding } from "../projects/projector";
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

  it.effect("reads 1,000 blocked issues on one poll when the tracker reads them together", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(pollStart);
      const issues = Array.from({ length: 1_200 }, (_, index) =>
        item(index + 1, { openBlockers: 1, changedAtMillis }),
      );
      const appliedAt = 700_000_000;
      const readTogether = {
        labelAppliedAt: new Map([
          ["needs-triage", appliedAt],
          ["ready", appliedAt],
        ]),
        openBlockerIds: ["#9000"],
      };
      const idsPerPoll = yield* Ref.make<ReadonlyArray<number>>([]);
      const base = tracker({ labelled: issues });
      const source = sourceOf("github", {
        ...base,
        labelTimesAndBlockers: (_workspace: WorkspaceIssueTrackerBinding, ids: ReadonlyArray<WorkItemId>) =>
          Effect.as(
            Ref.update(idsPerPoll, (counts) => [...counts, ids.length]),
            new Map(ids.map((id) => [id, readTogether])),
          ),
      });
      const ready = { ...labelled, parameters: [{ id: "label", value: "ready" }] };
      const reports = yield* Queue.unbounded<ConditionState | TriggerEvent>();
      yield* source.observe([labelled, ready]).pipe(
        Stream.runForEach((report) => Queue.offer(reports, report)),
        Effect.forkScoped,
      );
      const firstPoll = yield* Queue.takeN(reports, 1_000);
      yield* TestClock.adjust("60 seconds");
      const secondPoll = yield* Queue.takeN(reports, 200);
      const states = [...firstPoll, ...secondPoll].filter(isConditionState);

      assert.deepStrictEqual(yield* Ref.get(idsPerPoll), [1_000, 200]);
      assert.strictEqual(itemsOf(states).size, issues.length);
      assert.deepStrictEqual(
        new Set(states.map(({ conditions }) => conditions.map(({ revision }) => revision).join())),
        new Set([`label:needs-triage:${appliedAt}`]),
      );
      assert.deepStrictEqual(
        new Set(states.flatMap(({ filters }) => filters.map(({ reason }) => reason))),
        new Set(["blocked by #9000"]),
      );
    }),
  );

  it.effect("reads the unblocked issue first, then the batch, then at most 50 that the batch left out", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(pollStart);
      const reads = yield* Ref.make<ReadonlyArray<string>>([]);
      const record = (read: string) => Ref.update(reads, (earlier) => [...earlier, read]);
      const base = tracker({ labelled: [...blocked, item(200)] });
      const inBatch = numbers.slice(0, 60).map((number) => item(number).id);
      const source = sourceOf("github", {
        ...base,
        labelAppliedAt: (workspace: WorkspaceIssueTrackerBinding, id: WorkItemId) =>
          Effect.andThen(record(id), base.labelAppliedAt(workspace, id)),
        labelTimesAndBlockers: () =>
          Effect.as(
            record("batch"),
            new Map(inBatch.map((id) => [id, { labelAppliedAt: new Map(), openBlockerIds: ["#9000"] }])),
          ),
      });
      yield* observePolls(source, [labelled], 1);

      const alone = numbers.slice(60, 110).map((number) => item(number).id);
      assert.deepStrictEqual(yield* Ref.get(reads), [item(200).id, "batch", ...alone]);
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
