import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";

import { countingFetch } from "../testing/provider-request-counting";
import { runCriticalCaller } from "../testing/request-caller";
import { LinearClient } from "./client";
import { issueReadsOf } from "./host";
import {
  type FakeLinear,
  type FakeLinearIssue,
  fakeLinear,
  fakeLinearClientLayer,
  fakeLinearWorkspace,
} from "./request-count-fixtures";

const label = "ready-for-agent";
const updatedAtMillis = Date.UTC(2026, 10, 1);
const commentedAtMillis = Date.UTC(2026, 10, 2);

const labelledIssue = (number: number): FakeLinearIssue => ({
  identifier: `AUD-${number}`,
  createdAtMillis: updatedAtMillis,
  updatedAtMillis,
  labels: [label],
  blockerIds: [],
  comments: 1,
  commentedAtMillis: updatedAtMillis,
});

const commented = (issue: FakeLinearIssue): FakeLinearIssue => ({
  ...issue,
  comments: issue.comments + 1,
  commentedAtMillis,
});

const readsOf = Effect.fn("LinearChangeTimeTest.readsOf")(function* (linear: FakeLinear) {
  vi.stubGlobal("fetch", countingFetch(fakeLinear(linear)).fetch);
  return issueReadsOf(yield* LinearClient);
});

const changeTimesOf = (reads: ReturnType<typeof issueReadsOf>) =>
  reads
    .openItemsWithLabel(fakeLinearWorkspace, label)
    .pipe(
      Effect.map(
        ({ targets }) =>
          new Map<string, number | undefined>(
            targets.flatMap(({ items }) => items.map((item) => [item.id, item.changedAtMillis] as const)),
          ),
      ),
    );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Linear change time", () => {
  it.effect("moves with a new comment that leaves the issue's updatedAt", () =>
    Effect.gen(function* () {
      const issue = labelledIssue(1);
      const linear: FakeLinear = new Map([[issue.identifier, issue]]);
      const changeTimes = changeTimesOf(yield* readsOf(linear));

      const before = yield* changeTimes;
      linear.set(issue.identifier, commented(issue));
      const after = yield* changeTimes;

      assert.deepStrictEqual([before.get("AUD-1"), after.get("AUD-1")], [updatedAtMillis, commentedAtMillis]);
    }).pipe(Effect.provide(Layer.merge(fakeLinearClientLayer, runCriticalCaller))),
  );

  it.effect("moves with a new comment on an issue that this poll's rolling pages do not read", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(commentedAtMillis);
      const issues = Array.from({ length: 1_500 }, (_, index) => labelledIssue(index + 1));
      const linear: FakeLinear = new Map(issues.map((issue) => [issue.identifier, issue] as const));
      const changeTimes = changeTimesOf(yield* readsOf(linear));
      const last = labelledIssue(issues.length);

      yield* changeTimes;
      yield* changeTimes;
      linear.set(last.identifier, commented(last));
      const after = yield* changeTimes;

      assert.strictEqual(after.get(last.identifier), commentedAtMillis);
    }).pipe(Effect.provide(Layer.merge(fakeLinearClientLayer, runCriticalCaller))),
  );
});
