import { keyOf, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Latch from "effect/Latch";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient, type GitHubClientService } from "./client";
import {
  firstIssueId,
  githubTrackerInstance,
  issue,
  issueReads,
  registryState,
  secondIssueId,
  subscription,
  workspaceId,
} from "./trigger-source-fixtures";

const firstIssue = WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId });
const secondIssue = WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId });
const labelEvents: GitHubClientService["listIssueEvents"] = (_target, number) =>
  Effect.succeed([{ id: number, event: "labeled", labelName: "needs-triage", createdAtMillis: number }]);

describe("GitHub Trigger source after Start over", () => {
  it.effect("reports the unchanged Condition state of the item again, and of no other item", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(100_000);
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const reported = yield* Ref.make<ReadonlyArray<string>>([]);
      const observing = yield* source
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(
          Stream.runForEach(({ key }) => Ref.update(reported, (keys) => [...keys, keyOf(key)])),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      yield* Effect.yieldNow;
      const beforeStartOver = yield* Ref.get(reported);
      if (source.startOver === undefined) return assert.fail("expected the source to support Start over");

      yield* source.startOver(keyOf(firstIssue));
      yield* TestClock.adjust("60 seconds");
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(beforeStartOver.toSorted(), [keyOf(firstIssue), keyOf(secondIssue)]);
      assert.deepStrictEqual((yield* Ref.get(reported)).slice(beforeStartOver.length), [keyOf(firstIssue)]);
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () => Effect.succeed([issue(1), issue(2)]),
          listIssueEvents: labelEvents,
        }),
      ),
    ),
  );

  const readGate = Latch.makeUnsafe(true);

  it.effect("reports the item again when Start over arrives while a read is in flight", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(100_000);
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const reported = yield* Ref.make<ReadonlyArray<string>>([]);
      const observing = yield* source
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(
          Stream.runForEach(({ key }) => Ref.update(reported, (keys) => [...keys, keyOf(key)])),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      const beforeStartOver = yield* Ref.get(reported);
      if (source.startOver === undefined) return assert.fail("expected the source to support Start over");
      yield* readGate.close;
      yield* TestClock.adjust("60 seconds");

      yield* source.startOver(keyOf(firstIssue));
      yield* readGate.open;
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual((yield* Ref.get(reported)).slice(beforeStartOver.length), [keyOf(firstIssue)]);
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () => readGate.await.pipe(Effect.as([issue(1), issue(2)])),
          listIssueEvents: labelEvents,
        }),
      ),
    ),
  );
});
