import { IssueTrackerError, WorkflowCatalogKey } from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { OpenPullRequest, SourceControlProviderService } from "../source-control";
import { StackSelection } from "../stack-selection";
import { ItemRead, isConditionState, type TriggerEvent, type ConditionState } from "../trigger-source";
import { GitHubClient } from "./client";
import {
  firstIssueId,
  githubTrackerInstance,
  issue,
  issueNotBlockedKey,
  issueReads,
  registryState,
  subscription,
  workspaceId,
} from "./trigger-source-fixtures";

type OpenPullRequestsRead = SourceControlProviderService["openPullRequests"];

const stackFilterKey = WorkflowCatalogKey.make("github.blockers-have-open-pull-requests");
const label = [{ id: "label", value: "needs-triage" }];
const filtered = (filters: ReadonlyArray<WorkflowCatalogKey>) => ({
  ...subscription("github.issue-has-label", "labelled", label),
  filters,
});

const pullRequest = (number: number, closes: number, stack: OpenPullRequest["stack"]): OpenPullRequest => ({
  number,
  headBranch: `${closes}-work`,
  baseBranch: "main",
  draft: false,
  author: "maintainer",
  closingIssueNumbers: [closes],
  sameRepositoryHead: true,
  stack,
});

const blockedBy = (blockers: ReadonlyArray<number>) =>
  Layer.mock(GitHubClient, {
    ...issueReads,
    readIssue: (_target, number) => Effect.succeed({ ...issue(number), openBlockers: blockers.length }),
    listIssues: () => Effect.succeed([{ ...issue(1), openBlockers: blockers.length }]),
    listIssueEvents: () =>
      Effect.succeed([{ id: 1, event: "labeled", labelName: "needs-triage", createdAtMillis: 1_500 }]),
    listOpenBlockerNumbers: () => Effect.succeed([...blockers]),
  });

const stateOf = (reports: Iterable<ConditionState | TriggerEvent>) => {
  const [state] = [...reports].filter(isConditionState);
  return { filters: state?.filters, stackSelection: state?.stackSelection };
};

const unreadable: OpenPullRequestsRead = () =>
  Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 502" }));

describe("GitHub Trigger source, Blockers have open pull requests", () => {
  it.effect.each([
    {
      case: "passes with no open blocker, from the base branch",
      blockers: [],
      openPullRequests: unreadable,
      verdict: { holds: true, reason: null },
      stackSelection: StackSelection.cases.BaseBranch.make({ branch: "main" }),
    },
    {
      case: "passes on the top of the one stack that holds each blocker's pull request",
      blockers: [5, 6],
      openPullRequests: () =>
        Effect.succeed([
          pullRequest(20, 5, { number: 3, position: 1, size: 2 }),
          pullRequest(21, 6, { number: 3, position: 2, size: 2 }),
        ]),
      verdict: { holds: true, reason: null },
      stackSelection: StackSelection.cases.StackedOn.make({
        pullRequest: 21,
        headBranch: "6-work",
        stack: 3,
      }),
    },
    {
      case: "waits with the selection's reason when a blocker has no open pull request",
      blockers: [5, 6],
      openPullRequests: () => Effect.succeed([pullRequest(20, 5, null)]),
      verdict: { holds: false, reason: "No open pull request for these blockers: #6." },
      stackSelection: StackSelection.cases.Wait.make({
        reason: "No open pull request for these blockers: #6.",
      }),
    },
    {
      case: "waits with the reason when the open pull requests cannot be read",
      blockers: [5],
      openPullRequests: unreadable,
      verdict: { holds: false, reason: "The open pull requests could not be read: GitHub returned 502" },
      stackSelection: StackSelection.cases.Wait.make({
        reason: "The open pull requests could not be read: GitHub returned 502",
      }),
    },
  ])("$case", ({ blockers, openPullRequests, verdict, stackSelection }) =>
    Effect.gen(function* () {
      const source = githubTrackerInstance(
        yield* GitHubClient,
        Effect.succeed({ ...registryState }),
        null,
        openPullRequests,
      );
      const reports = yield* source
        .observe([filtered([stackFilterKey])])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(stateOf(reports), {
        filters: [
          {
            filter: issueNotBlockedKey,
            holds: blockers.length === 0,
            reason: blockers.length === 0 ? null : `blocked by ${blockers.map((n) => `#${n}`).join(", ")}`,
          },
          { filter: stackFilterKey, ...verdict },
        ],
        stackSelection,
      });
    }).pipe(Effect.provide(blockedBy(blockers))),
  );

  it.effect("decides again on the next poll after a blocker's pull request opens, with no issue change", () =>
    Effect.gen(function* () {
      const openPullRequests = vi
        .fn<OpenPullRequestsRead>(() => Effect.succeed([pullRequest(20, 5, null)]))
        .mockReturnValueOnce(Effect.succeed([]));
      const source = githubTrackerInstance(
        yield* GitHubClient,
        Effect.succeed({ ...registryState }),
        null,
        openPullRequests,
      );
      const selections = yield* Ref.make<ReadonlyArray<string | undefined>>([]);
      const observing = yield* source.observe([filtered([stackFilterKey])]).pipe(
        Stream.filter(isConditionState),
        Stream.runForEach(({ stackSelection }) =>
          Ref.update(selections, (tags) => [...tags, stackSelection?._tag]),
        ),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(yield* Ref.get(selections), ["Wait", "StackedOn"]);
    }).pipe(Effect.provide(blockedBy([5]))),
  );

  it.effect("reads no pull requests for a Trigger with only Issue is not blocked", () =>
    Effect.gen(function* () {
      const openPullRequests = vi.fn<OpenPullRequestsRead>(() => Effect.succeed([]));
      const source = githubTrackerInstance(
        yield* GitHubClient,
        Effect.succeed({ ...registryState }),
        null,
        openPullRequests,
      );
      const reports = yield* source
        .observe([filtered([issueNotBlockedKey])])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(stateOf(reports), {
        filters: [{ filter: issueNotBlockedKey, holds: false, reason: "blocked by #5" }],
        stackSelection: undefined,
      });
      assert.strictEqual(openPullRequests.mock.calls.length, 0);
    }).pipe(Effect.provide(blockedBy([5]))),
  );

  it.effect.each([
    { case: "passes", openPullRequests: [pullRequest(20, 5, null)], verdict: { holds: true, reason: null } },
    {
      case: "waits",
      openPullRequests: [],
      verdict: { holds: false, reason: "No open pull request for these blockers: #5." },
    },
  ])(
    "$case at the read of one item, from the blocker ids and a new pull request read",
    ({ openPullRequests, verdict }) =>
      Effect.gen(function* () {
        const source = githubTrackerInstance(
          yield* GitHubClient,
          Effect.succeed({ ...registryState }),
          null,
          () => Effect.succeed(openPullRequests),
        );
        const trigger = filtered([stackFilterKey]);
        const event = {
          key: { _tag: "Issue" as const, workspace: workspaceId, id: firstIssueId },
          revision: "label:needs-triage:1500",
          cause: { _tag: "Unknown" as const },
          atMillis: 1,
          entry: trigger.entry,
          workspace: workspaceId,
        };
        const result = yield* source.readItem?.(event, trigger) ?? Effect.die("missing readItem");

        assert.deepStrictEqual(
          ItemRead.$match(result, {
            Ended: ({ reason }) => ({ reason }),
            Current: ({ filters }) => filters.find(({ filter }) => filter === stackFilterKey),
          }),
          { filter: stackFilterKey, ...verdict },
        );
      }).pipe(Effect.provide(blockedBy([5]))),
  );
});
