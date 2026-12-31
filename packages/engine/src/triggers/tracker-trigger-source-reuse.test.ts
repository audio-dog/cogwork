import { keyOf, type WorkItemId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import {
  IssueTrackerError,
  type ListedTrackerItem,
  type TrackerComment,
} from "../issue-tracker/issue-tracker";
import type { WorkspaceIssueTrackerBinding } from "../projector";
import { emptyService } from "../source-control";
import { trackerTriggerSourceOf } from "./tracker-trigger-source";
import {
  registryState,
  issueHasLabelKey,
  newCommentKey,
  issueNotBlockedKey,
  firstIssueId,
  subscription,
  item,
  comment,
  repositoryRead,
  tracker,
} from "./tracker-trigger-source-fixtures";
import {
  type ConditionState,
  isConditionState,
  type TriggerEvent,
  type TriggerSource,
} from "./trigger-source";

describe("reuses the reads of an issue whose change time did not move", () => {
  const pollStart = 864_000_000;
  const changedAt = 800_000_000;
  const unblocked = item(1, { changedAtMillis: changedAt });
  const blocked = item(2, { changedAtMillis: changedAt, openBlockers: 2 });
  const personComment = comment("7", 863_000_000, true);

  interface PollState {
    readonly items: ReadonlyArray<ListedTrackerItem>;
    readonly comments?: ReadonlyArray<TrackerComment>;
    readonly failingProse?: WorkItemId;
    readonly failingBlockers?: WorkItemId;
  }

  const countingTracker = (
    states: ReadonlyArray<PollState>,
    reads: Array<{ poll: number; read: string }>,
  ) => {
    const listed: Array<PollState> = [];
    const current = () => listed.at(-1) ?? { items: [] };
    const record = (read: string) => reads.push({ poll: listed.length, read });
    const base = tracker({});
    return {
      ...base,
      openItemsWithLabel: () => {
        const state = states[listed.length] ?? { items: [] };
        listed.push(state);
        return Effect.succeed(repositoryRead(state.items));
      },
      readTriggerProse: (_workspace: WorkspaceIssueTrackerBinding, id: WorkItemId) => {
        record(`prose ${id}`);
        return current().failingProse === id
          ? Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 502" }))
          : Effect.succeed({ body: "Body", comments: current().comments ?? [] });
      },
      labelAppliedAt: (_workspace: WorkspaceIssueTrackerBinding, id: WorkItemId) => {
        record(`label ${id}`);
        return Effect.succeed(700_000_000);
      },
      openBlockerIds: (_workspace: WorkspaceIssueTrackerBinding, id: WorkItemId) => {
        record(`blockers ${id}`);
        const openBlockers = current().items.find((listedItem) => listedItem.id === id)?.openBlockers ?? 0;
        return current().failingBlockers === id
          ? Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 500" }))
          : Effect.succeed(Array.from({ length: openBlockers }, (_, index) => `#${100 + index}`));
      },
    };
  };

  const labelled = subscription(issueHasLabelKey, "labelled");
  const subscriptions = [
    { ...labelled, filters: [issueNotBlockedKey] },
    subscription(newCommentKey, "commented"),
  ];

  const observePolls = Effect.fn("TrackerTriggerSourceTest.observePolls")(function* (
    source: TriggerSource,
    polls: number,
  ) {
    const emitted: Array<ConditionState | TriggerEvent> = [];
    const emit = (event: ConditionState | TriggerEvent) =>
      Effect.sync(() => {
        emitted.push(event);
      });
    const observing = yield* source
      .observe(subscriptions)
      .pipe(Stream.runForEach(emit), Effect.forkChild({ startImmediately: true }));
    const perPoll = yield* Effect.forEach(
      Array.from({ length: polls }, (_, poll) => poll),
      (poll) =>
        (poll === 0 ? Effect.yieldNow : TestClock.adjust("60 seconds")).pipe(
          Effect.map(() => emitted.splice(0)),
        ),
      { concurrency: 1 },
    );
    yield* Fiber.interrupt(observing);
    const reports = perPoll.flat();
    return {
      latestStates: new Map(
        reports.filter(isConditionState).map((state) => [keyOf(state.key), state] as const),
      ),
      lastPollEvents: (perPoll.at(-1) ?? []).filter((report) => !isConditionState(report)),
    };
  });

  const sourceOver = (states: ReadonlyArray<PollState>, reads: Array<{ poll: number; read: string }>) =>
    trackerTriggerSourceOf(
      "github",
      countingTracker(states, reads),
      emptyService.openPullRequests,
      Effect.succeed({ ...registryState }),
      null,
    );

  it.effect.each([
    {
      case: "sends no per-issue read when no issue changed",
      states: [{ items: [unblocked, blocked] }, { items: [unblocked, blocked] }],
      lastPollReads: [],
    },
    {
      case: "reads again only the issue whose change time moved",
      states: [
        { items: [unblocked, blocked] },
        { items: [{ ...unblocked, changedAtMillis: changedAt + 1_000 }, blocked] },
      ],
      lastPollReads: ["prose #1", "label #1"],
    },
    {
      case: "reads again only the blocker ids when the open blocker count changed",
      states: [{ items: [unblocked, blocked] }, { items: [unblocked, { ...blocked, openBlockers: 1 }] }],
      lastPollReads: ["blockers #2"],
    },
    {
      case: "passes the filter at once when an issue's last blocker closed",
      states: [{ items: [unblocked, blocked] }, { items: [unblocked, { ...blocked, openBlockers: 0 }] }],
      lastPollReads: [],
    },
    {
      case: "emits a person's comment posted between two polls",
      states: [
        { items: [unblocked] },
        { items: [{ ...unblocked, changedAtMillis: 863_000_000 }], comments: [personComment] },
      ],
      lastPollReads: ["prose #1", "label #1"],
    },
    {
      case: "reads again an issue whose read failed on the last poll",
      states: [{ items: [unblocked, blocked], failingProse: firstIssueId }, { items: [unblocked, blocked] }],
      lastPollReads: ["prose #1", "label #1"],
    },
    {
      case: "reads again the blocker ids whose read failed on the last poll",
      states: [{ items: [unblocked, blocked], failingBlockers: blocked.id }, { items: [unblocked, blocked] }],
      lastPollReads: ["blockers #2"],
    },
    {
      case: "keeps no reads of an issue that left the list",
      states: [{ items: [unblocked, blocked] }, { items: [blocked] }, { items: [unblocked, blocked] }],
      lastPollReads: ["prose #1", "label #1"],
    },
    {
      case: "reads every poll an issue whose adapter gives no change time",
      states: [{ items: [item(1)] }, { items: [item(1)] }],
      lastPollReads: ["prose #1", "label #1"],
    },
    {
      case: "reads again an issue that changed within the grace before the poll",
      states: [
        { items: [{ ...unblocked, changedAtMillis: pollStart - 10_000 }] },
        { items: [{ ...unblocked, changedAtMillis: pollStart - 10_000 }] },
      ],
      lastPollReads: ["prose #1", "label #1"],
    },
  ])("$case", ({ states, lastPollReads }) =>
    Effect.gen(function* () {
      yield* TestClock.setTime(pollStart);
      const reads: Array<{ poll: number; read: string }> = [];
      const reused = yield* observePolls(sourceOver(states, reads), states.length);
      const fresh = yield* observePolls(sourceOver(states.slice(-1), []), 1);

      assert.deepStrictEqual(
        reads.flatMap(({ poll, read }) => (poll === states.length ? [read] : [])),
        lastPollReads,
      );
      assert.deepStrictEqual(reused, fresh);
      assert.isNotEmpty(reused.latestStates);
    }),
  );
});
