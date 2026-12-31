import { keyOf, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient } from "./client";
import {
  firstIssueId,
  githubTrackerInstance,
  issue,
  issueReads,
  registryState,
  subscription,
  workspaceId,
} from "./trigger-source-fixtures";

const labeled = [
  { id: 1, event: "labeled", labelName: "needs-triage", actorLogin: "maintainer", createdAtMillis: 1 },
];
const firstIssue = WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId });

describe("GitHub Trigger source, read of one item after an engine write", () => {
  it.effect.each([
    {
      case: "reports nothing while the issue changed within the grace",
      now: 0,
      listed: [],
      writtenChangedAt: 0,
      labelReads: [[]],
      reported: [],
    },
    {
      case: "reports the issue once it has settled",
      now: 100_000,
      listed: [],
      writtenChangedAt: 0,
      labelReads: [labeled],
      reported: [keyOf(firstIssue)],
    },
    {
      case: "reports nothing once the issue has settled and no event names who added its label",
      now: 100_000,
      listed: [],
      writtenChangedAt: 0,
      labelReads: [[]],
      reported: [],
    },
    {
      case: "keeps the condition a poll reported while the written issue changed within the grace",
      now: 100_000,
      listed: [1],
      writtenChangedAt: 100_000,
      labelReads: [labeled, []],
      reported: [keyOf(firstIssue)],
    },
  ])("$case", ({ now, listed, writtenChangedAt, labelReads, reported: expected }) =>
    Effect.gen(function* () {
      yield* TestClock.setTime(now);
      const source = githubTrackerInstance(yield* GitHubClient, Effect.succeed({ ...registryState }));
      const reported = yield* Ref.make<ReadonlyArray<string>>([]);
      const observing = yield* source
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(
          Stream.runForEach(({ key }) => Ref.update(reported, (keys) => [...keys, keyOf(key)])),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      if (source.readNow === undefined) return assert.fail("expected the source to support a read now");

      yield* source.readNow(firstIssue);
      yield* TestClock.adjust("1 second");
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(yield* Ref.get(reported), expected);
    }).pipe(
      Effect.provide(
        Layer.unwrap(
          Effect.map(Ref.make(0), (reads) =>
            Layer.mock(GitHubClient, {
              ...issueReads,
              listIssues: () => Effect.succeed(listed.map((number) => issue(number))),
              readIssue: (_target, number) =>
                Effect.succeed(Object.assign(issue(number), { updatedAtMillis: writtenChangedAt })),
              listIssueEvents: () =>
                Effect.map(
                  Ref.getAndUpdate(reads, (count) => count + 1),
                  (read) => labelReads[read] ?? [],
                ),
            }),
          ),
        ),
      ),
    ),
  );
});
