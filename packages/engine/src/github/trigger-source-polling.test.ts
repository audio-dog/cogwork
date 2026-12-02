import { IssueTrackerError, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it, type Mock, vi } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { isTriggerEvent, triggerEventsOf } from "../tracker-trigger-source-fixtures";
import type { TriggerEvent } from "../trigger-source";
import { GitHubClient, type GitHubClientService, type RawIssue } from "./client";
import {
  firstIssueId,
  githubTrackerInstance,
  issue,
  issueReads,
  secondIssueId,
  registryState,
  subscription,
  workspaceId,
} from "./trigger-source-fixtures";

const issueWith = (number: number, changes: Partial<RawIssue>) => Object.assign(issue(number), changes);

describe("GitHub Trigger sources", () => {
  it.effect("holds item 51 for the next poll", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const collected = yield* source
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(Stream.take(51), Stream.runCollect, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;

      assert.isUndefined(collected.pollUnsafe());

      yield* TestClock.adjust("60 seconds");
      const events = yield* Fiber.join(collected);
      assert.lengthOf(events, 51);
      assert.strictEqual(triggerEventsOf(events).at(-1)?.revision, "label:needs-triage:51");
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () => Effect.succeed(Array.from({ length: 51 }, (_, index) => issue(index + 1))),
          listIssueEvents: (_target, number) =>
            Effect.succeed([
              { id: number, event: "labeled", labelName: "needs-triage", createdAtMillis: number },
            ]),
          listTriggerComments: () => Effect.succeed([]),
        }),
      ),
    ),
  );

  const firstEvent = Deferred.makeUnsafe<void>();
  const secondRead = Deferred.makeUnsafe<void>();
  const longPollIssues: Mock<GitHubClientService["listIssues"]> = vi.fn<GitHubClientService["listIssues"]>(
    (_target, _options) =>
      longPollIssues.mock.calls.length === 1
        ? TestClock.adjust("100 seconds").pipe(
            Effect.map(() => [
              issueWith(1, { updatedAtMillis: 90_000 }),
              issueWith(2, { labels: [], updatedAtMillis: 190_000 }),
            ]),
          )
        : Deferred.succeed(secondRead, undefined).pipe(Effect.map(() => [])),
  );

  it.effect("starts the next tracker read before updates made during a long poll", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(100_000);
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const running = yield* source
        .observe([
          subscription("github.new-comment-from-person", "comment", [{ id: "label", value: "needs-triage" }]),
        ])
        .pipe(
          Stream.tap(() => Deferred.succeed(firstEvent, undefined)),
          Stream.runDrain,
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Deferred.await(firstEvent);
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      yield* Deferred.await(secondRead);

      assert.strictEqual(longPollIssues.mock.calls[1]?.[1]?.since, 70_000);
      yield* Fiber.interrupt(running);
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: longPollIssues,
          listTriggerComments: () =>
            Effect.succeed([
              {
                id: 1,
                authorLogin: "maintainer",
                authorAssociation: "MEMBER",
                body: "new",
                createdAtMillis: 90_000,
              },
            ]),
        }),
      ),
    ),
  );

  const changedOnce = vi
    .fn<GitHubClientService["listIssues"]>(() => Effect.succeed([]))
    .mockReturnValueOnce(Effect.succeed([issue(1), issue(2)]));
  const issuesChangedOnce: GitHubClientService["listIssues"] = (target, query) =>
    query?.label === undefined ? changedOnce(target, query) : Effect.succeed([issue(1), issue(2)]);
  const labelEventsFailingOnce = vi
    .fn<GitHubClientService["listIssueEvents"]>((_target, number) =>
      Effect.succeed([{ id: number, event: "labeled", labelName: "needs-triage", createdAtMillis: number }]),
    )
    .mockReturnValueOnce(
      Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "issue read failed" })),
    );

  it.effect("reads a failed GitHub issue again and admits the unchanged issue on the next poll", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(100_000);
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const admitted = yield* Ref.make<ReadonlyArray<TriggerEvent["key"]>>([]);
      const observing = yield* source
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(
          Stream.runForEach(({ key }) => Ref.update(admitted, (keys) => [...keys, key])),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(yield* Ref.get(admitted), [
        WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId }),
        WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
      ]);
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: issuesChangedOnce,
          listIssueEvents: labelEventsFailingOnce,
          listTriggerComments: () => Effect.succeed([]),
        }),
      ),
    ),
  );

  const changedBeforeFirstPoll = (number: number) => issueWith(number, { updatedAtMillis: 50_000 });
  const issuesChangedBeforeFirstPoll: GitHubClientService["listIssues"] = (_target, query) =>
    Effect.succeed(
      [changedBeforeFirstPoll(1), changedBeforeFirstPoll(2)].filter(
        ({ updatedAtMillis }) => updatedAtMillis >= (query?.since ?? 0),
      ),
    );
  const firstIssueCommentReads = { count: 0 };
  const commentsFailingOnce: GitHubClientService["listTriggerComments"] = (_target, number) => {
    if (number === 1) firstIssueCommentReads.count += 1;
    const fails = number === 1 && firstIssueCommentReads.count === 1;
    if (fails) {
      return Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "comment read failed" }));
    }
    return Effect.succeed([
      {
        id: number * 100,
        authorLogin: "maintainer",
        authorAssociation: "MEMBER",
        body: "new",
        createdAtMillis: 40_000 + number,
      },
    ]);
  };

  it.effect(
    "reports a failed comment read in health and emits its comment on the next poll though the issue did not change",
    () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(100_000);
        const client = yield* GitHubClient;
        const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
        const emitted = yield* Ref.make<ReadonlyArray<readonly [TriggerEvent["key"], string]>>([]);
        const health = yield* Ref.make<ReadonlyArray<string | null>>([]);
        const observing = yield* source
          .observe(
            [
              subscription("github.new-comment-from-person", "comment", [
                { id: "label", value: "needs-triage" },
              ]),
            ],
            undefined,
            (message) => Ref.update(health, (messages) => [...messages, message]),
          )
          .pipe(
            Stream.filter(isTriggerEvent),
            Stream.runForEach(({ key, revision }) =>
              Ref.update(emitted, (events) => [...events, [key, revision] as const]),
            ),
            Effect.forkChild({ startImmediately: true }),
          );
        yield* Effect.yieldNow;
        yield* TestClock.adjust("60 seconds");
        yield* Effect.yieldNow;
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(yield* Ref.get(emitted), [
          [
            WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId }),
            "comment:200:label:needs-triage",
          ],
          [
            WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
            "comment:100:label:needs-triage",
          ],
          [
            WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId }),
            "comment:200:label:needs-triage",
          ],
        ]);
        assert.deepStrictEqual(yield* Ref.get(health), [
          "#1: comment read failed (workspace github-workspace)",
          null,
        ]);
      }).pipe(
        Effect.provide(
          Layer.mock(GitHubClient, {
            ...issueReads,
            listIssues: issuesChangedBeforeFirstPoll,
            listTriggerComments: commentsFailingOnce,
          }),
        ),
      ),
  );

  it.effect("keeps distinct items that share one source revision", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const collected = yield* source
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(
          Stream.take(2),
          Stream.runCollect,
          Effect.timeoutOption("1 second"),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("1 second");

      const result = yield* Fiber.join(collected);
      assert.isTrue(Option.isSome(result));
      assert.deepStrictEqual(
        Option.getOrThrow(result).map(({ key }) => key),
        [
          WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
          WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId }),
        ],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () => Effect.succeed([issue(1), issue(2)]),
          listIssueEvents: () =>
            Effect.succeed([{ id: 1, event: "labeled", labelName: "needs-triage", createdAtMillis: 1_500 }]),
          listTriggerComments: () => Effect.succeed([]),
        }),
      ),
    ),
  );
});
