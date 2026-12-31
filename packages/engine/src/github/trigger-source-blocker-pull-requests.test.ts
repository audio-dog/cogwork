import { IssueTrackerError, WorkflowCatalogKey } from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { OpenPullRequest, SourceControlProviderService } from "../source-control";
import { StackSelection } from "../stack-selection";
import {
  ItemRead,
  isConditionState,
  type TriggerEvent,
  type ConditionState,
} from "../triggers/trigger-source";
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
const labelled = subscription("github.issue-has-label", "labelled", label);
const filtered = (filters: ReadonlyArray<WorkflowCatalogKey>) => ({ ...labelled, filters });

const pullRequest = (
  number: number,
  closes: number,
  stack: OpenPullRequest["stack"],
  trustedAuthor = true,
): OpenPullRequest => ({
  number,
  headBranch: `${closes}-work`,
  baseBranch: "main",
  draft: false,
  author: "maintainer",
  byConnectedAccount: true,
  trustedAuthor,
  closingIssueNumbers: [closes],
  sameRepositoryHead: true,
  stack,
});

interface Blocker {
  readonly number: number;
  readonly repository: string;
}

const local = (...numbers: ReadonlyArray<number>): ReadonlyArray<Blocker> =>
  numbers.map((number) => ({ number, repository: "acme/example" }));

const blockedIssue = (number: number, openBlockers: number) => {
  const read = issue(number);
  return { ...read, openBlockers };
};

const blockedBy = (blockers: ReadonlyArray<Blocker>, openBlockers = blockers.length) =>
  Layer.mock(GitHubClient, {
    ...issueReads,
    readIssue: (_target, number) => Effect.succeed(blockedIssue(number, openBlockers)),
    listIssues: () => Effect.succeed([blockedIssue(1, openBlockers)]),
    listIssueEvents: () =>
      Effect.succeed([
        {
          id: 1,
          event: "labeled",
          labelName: "needs-triage",
          actorLogin: "maintainer",
          createdAtMillis: 1_500,
        },
      ]),
    listOpenBlockers: () => Effect.succeed([...blockers]),
  });

const stateOf = (reports: Iterable<ConditionState | TriggerEvent>) => {
  const [state] = [...reports].filter(isConditionState);
  return {
    verdict: state?.filters.find(({ filter }) => filter === stackFilterKey),
    stackSelection: state?.stackSelection,
  };
};

const unreadable: OpenPullRequestsRead = () =>
  Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 502" }));

describe("GitHub Trigger source, Blockers have open pull requests", () => {
  it.effect.each([
    {
      case: "passes with no open blocker, from the base branch",
      blockers: local(),
      openPullRequests: unreadable,
      verdict: { holds: true, reason: null },
      stackSelection: StackSelection.cases.BaseBranch.make({ branch: "main" }),
    },
    {
      case: "passes on the top of the one stack that holds each blocker's pull request",
      blockers: local(5, 6),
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
      blockers: local(5, 6),
      openPullRequests: () => Effect.succeed([pullRequest(20, 5, null)]),
      verdict: { holds: false, reason: "No open pull request for these blockers: #6." },
      stackSelection: StackSelection.cases.Wait.make({
        reason: "No open pull request for these blockers: #6.",
      }),
    },
    {
      case: "waits when the blocker's only open pull request is from an untrusted author",
      blockers: local(5),
      openPullRequests: () => Effect.succeed([pullRequest(20, 5, null, false)]),
      verdict: { holds: false, reason: "No open pull request for these blockers: #5." },
      stackSelection: StackSelection.cases.Wait.make({
        reason: "No open pull request for these blockers: #5.",
      }),
    },
    {
      case: "waits with the reason when the open pull requests cannot be read",
      blockers: local(5),
      openPullRequests: unreadable,
      verdict: { holds: false, reason: "The open pull requests could not be read: GitHub returned 502" },
      stackSelection: StackSelection.cases.Wait.make({
        reason: "The open pull requests could not be read: GitHub returned 502",
      }),
    },
    {
      case: "waits when a blocker in another repository has the number of a local pull request's issue",
      blockers: [{ number: 5, repository: "other-org/lib" }],
      openPullRequests: () => Effect.succeed([pullRequest(20, 5, null)]),
      verdict: { holds: false, reason: "No open pull request for these blockers: other-org/lib#5." },
      stackSelection: StackSelection.cases.Wait.make({
        reason: "No open pull request for these blockers: other-org/lib#5.",
      }),
    },
    {
      case: "waits when the blocker count names a blocker that the id read does not return",
      blockers: local(),
      openBlockers: 1,
      openPullRequests: unreadable,
      verdict: { holds: false, reason: "The blockers of this item could not be read." },
      stackSelection: StackSelection.cases.Wait.make({
        reason: "The blockers of this item could not be read.",
      }),
    },
  ])("$case", ({ blockers, openBlockers, openPullRequests, verdict, stackSelection }) =>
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
        verdict: { filter: stackFilterKey, ...verdict },
        stackSelection,
      });
    }).pipe(Effect.provide(blockedBy(blockers, openBlockers))),
  );

  it.effect(
    "decides again on each poll as a blocker's pull request opens and closes, with no issue change",
    () =>
      Effect.gen(function* () {
        const openPullRequests = vi
          .fn<OpenPullRequestsRead>(() => Effect.succeed([]))
          .mockReturnValueOnce(Effect.succeed([]))
          .mockReturnValueOnce(Effect.succeed([pullRequest(20, 5, null)]));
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
        yield* TestClock.adjust("60 seconds");
        yield* Effect.yieldNow;
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(yield* Ref.get(selections), ["Wait", "StackedOn", "Wait"]);
      }).pipe(Effect.provide(blockedBy(local(5)))),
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

      const [state] = [...reports].filter(isConditionState);

      assert.deepStrictEqual(
        { filters: state?.filters, stackSelection: state?.stackSelection },
        {
          filters: [{ filter: issueNotBlockedKey, holds: false, reason: "blocked by #5" }],
          stackSelection: undefined,
        },
      );
      assert.strictEqual(openPullRequests.mock.calls.length, 0);
    }).pipe(Effect.provide(blockedBy(local(5)))),
  );

  it.effect.each([
    {
      case: "passes, from the blocker ids and a new pull request read",
      filters: [stackFilterKey],
      openPullRequests: [pullRequest(20, 5, null)],
      read: {
        verdict: { filter: stackFilterKey, holds: true, reason: null },
        stackSelection: StackSelection.cases.StackedOn.make({
          pullRequest: 20,
          headBranch: "5-work",
          stack: null,
        }),
      },
    },
    {
      case: "waits, from the blocker ids and a new pull request read",
      filters: [stackFilterKey],
      openPullRequests: [],
      read: {
        verdict: {
          filter: stackFilterKey,
          holds: false,
          reason: "No open pull request for these blockers: #5.",
        },
        stackSelection: StackSelection.cases.Wait.make({
          reason: "No open pull request for these blockers: #5.",
        }),
      },
    },
    {
      case: "gives no selection for a Trigger with only Issue is not blocked",
      filters: [issueNotBlockedKey],
      openPullRequests: [pullRequest(20, 5, null)],
      read: { verdict: undefined, stackSelection: undefined },
    },
  ])("$case at the read of one item", ({ filters, openPullRequests, read }) =>
    Effect.gen(function* () {
      const source = githubTrackerInstance(
        yield* GitHubClient,
        Effect.succeed({ ...registryState }),
        null,
        () => Exit.succeed(openPullRequests),
      );
      const trigger = filtered(filters);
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
          Current: ({ filters: verdicts, stackSelection }) => ({
            verdict: verdicts.find(({ filter }) => filter === stackFilterKey),
            stackSelection,
          }),
        }),
        read,
      );
    }).pipe(Effect.provide(blockedBy(local(5)))),
  );
});
