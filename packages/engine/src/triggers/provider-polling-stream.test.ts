import {
  Cause,
  IssueTrackerType,
  WorkflowCatalogKey,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Latch from "effect/Latch";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "../projector";
import { providerPollingStream, type WorkspaceRead } from "./provider-polling-stream";
import { registered } from "./tracker-trigger-source-fixtures";
import { ConditionState, isConditionState, type TriggerEvent } from "./trigger-source";

const slowId = WorkspaceId.make("slow");
const quickId = WorkspaceId.make("quick");
const workspaceOf = (id: WorkspaceId) =>
  registered(id, { type: IssueTrackerType.make("github"), connectionId: "unbound" });
const slow = workspaceOf(slowId);
const quick = workspaceOf(quickId);

const labelled = (workspace: WorkspaceId, revision: string) =>
  ConditionState.make({
    key: WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1") }),
    workspace,
    conditions: [
      {
        entry: WorkflowCatalogKey.make("github.issue-has-label"),
        parameters: [],
        revision,
        cause: Cause.cases.Unknown.make({}),
        atMillis: 1_000,
      },
    ],
    filters: [],
    assignees: [],
  });

const readOf = (states: ReadonlyArray<ConditionState>): WorkspaceRead<number> => ({
  events: [],
  conditions: { states, unread: new Set() },
  cursor: 0,
  failures: [],
});

type PollRead = (poll: number) => Effect.Effect<WorkspaceRead<number>, IssueTrackerError>;

const summaryOf = (report: ConditionState | TriggerEvent) =>
  isConditionState(report)
    ? `${report.workspace}:${report.conditions.map(({ revision }) => revision).join(",")}`
    : "";

const observeWorkspaces = Effect.fn("ProviderPollingStreamTest.observeWorkspaces")(function* (
  initial: ReadonlyArray<RegisteredWorkspace>,
  reads: ReadonlyMap<WorkspaceId, PollRead>,
) {
  const registry = yield* Ref.make(initial);
  const polled = yield* Ref.make<ReadonlyArray<WorkspaceId>>([]);
  const reported = yield* Ref.make<ReadonlyArray<string>>([]);
  const health = yield* Ref.make<string | null>(null);
  const read = (workspace: RegisteredWorkspace) =>
    Effect.gen(function* () {
      const polls = yield* Ref.updateAndGet(polled, (current) => [...current, workspace.config.id]);
      const count = polls.filter((id) => id === workspace.config.id).length;
      const readWorkspace = reads.get(workspace.config.id);
      return yield* readWorkspace === undefined ? Effect.succeed(readOf([])) : readWorkspace(count);
    });
  const observing = yield* providerPollingStream<number>("github")
    .observe({
      workspaces: Ref.get(registry),
      read,
      readReport: () => Effect.succeedNone,
      reportHealth: (message) => Ref.set(health, message),
    })
    .pipe(
      Stream.runForEach((report) => Ref.update(reported, (current) => [...current, summaryOf(report)])),
      Effect.forkChild({ startImmediately: true }),
    );
  yield* Effect.yieldNow;
  const reportedSince = Ref.getAndSet(reported, []);
  return { registry, polled, reportedSince, health, observing };
});

describe("Provider poll stream", () => {
  it.effect(
    "reports each change in one Workspace within one poll interval while another Workspace's read stays open for 15 minutes",
    () =>
      Effect.gen(function* () {
        const slowReadEnds = yield* Latch.make(false);
        const { reportedSince, observing } = yield* observeWorkspaces(
          [slow, quick],
          new Map([
            [slowId, () => Effect.as(slowReadEnds.await, readOf([]))],
            [quickId, (poll: number) => Effect.succeed(readOf([labelled(quickId, `quick-${poll}`)]))],
          ]),
        );
        const firstPoll = yield* reportedSince;
        yield* TestClock.adjust("15 minutes");
        const laterPolls = yield* reportedSince;
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(
          [firstPoll, laterPolls],
          [["quick:quick-1"], Array.from({ length: 15 }, (_, poll) => `quick:quick-${poll + 2}`)],
        );
      }),
  );

  it.effect(
    "reads a Workspace registered while observing within one poll interval and stops reading a removed one",
    () =>
      Effect.gen(function* () {
        const { registry, polled, observing } = yield* observeWorkspaces([slow], new Map());
        yield* Ref.set(registry, [quick]);
        yield* TestClock.adjust("60 seconds");
        yield* TestClock.adjust("60 seconds");
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(yield* Ref.get(polled), [slowId, quickId, quickId]);
      }),
  );

  it.effect(
    "keeps reporting the other Workspaces while one Workspace's read fails, and names it in health until it reads",
    () =>
      Effect.gen(function* () {
        const { reportedSince, health, observing } = yield* observeWorkspaces(
          [slow, quick],
          new Map<WorkspaceId, PollRead>([
            [
              slowId,
              (poll) =>
                poll === 1
                  ? Effect.fail(
                      new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 502" }),
                    )
                  : Effect.succeed(readOf([])),
            ],
            [quickId, (poll) => Effect.succeed(readOf([labelled(quickId, `quick-${poll}`)]))],
          ]),
        );
        const firstPoll = yield* reportedSince;
        const failedHealth = yield* Ref.get(health);
        yield* TestClock.adjust("60 seconds");
        yield* Effect.yieldNow;
        const secondPoll = yield* reportedSince;
        const recoveredHealth = yield* Ref.get(health);
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(
          [firstPoll, failedHealth, secondPoll, recoveredHealth],
          [["quick:quick-1"], "GitHub returned 502 (workspace slow)", ["quick:quick-2"], null],
        );
      }),
  );

  it.effect("starts the next poll of a Workspace after the reset that its rate-limited read names", () =>
    Effect.gen(function* () {
      const { polled, observing } = yield* observeWorkspaces(
        [slow],
        new Map<WorkspaceId, PollRead>([
          [
            slowId,
            (poll) =>
              poll === 1
                ? Effect.fail(
                    new IssueTrackerError({
                      reason: "rate-limited",
                      message: "the request budget stops trigger-poll requests",
                      retryAfterMillis: 600_000,
                    }),
                  )
                : Effect.succeed(readOf([])),
          ],
        ]),
      );
      yield* TestClock.adjust("9 minutes");
      const beforeReset = (yield* Ref.get(polled)).length;
      yield* TestClock.adjust("1 minute");
      yield* Effect.yieldNow;
      const afterReset = (yield* Ref.get(polled)).length;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual([beforeReset, afterReset], [1, 2]);
    }),
  );

  it.effect("ends a Condition state only on a read of its own Workspace", () =>
    Effect.gen(function* () {
      const secondSlowRead = yield* Latch.make(false);
      const { reportedSince, observing } = yield* observeWorkspaces(
        [slow, quick],
        new Map([
          [
            slowId,
            (poll: number) =>
              poll === 1
                ? Effect.succeed(readOf([labelled(slowId, "slow-1")]))
                : Effect.as(secondSlowRead.await, readOf([])),
          ],
          [
            quickId,
            (poll: number) => Effect.succeed(readOf(poll === 1 ? [labelled(quickId, "quick-1")] : [])),
          ],
        ]),
      );
      const firstPoll = yield* reportedSince;
      yield* TestClock.adjust("60 seconds");
      yield* Effect.yieldNow;
      const quickEnded = yield* reportedSince;
      yield* secondSlowRead.open;
      yield* Effect.yieldNow;
      yield* Effect.yieldNow;
      const slowEnded = yield* reportedSince;
      yield* Fiber.interrupt(observing);

      assert.deepStrictEqual(
        [firstPoll.toSorted(), quickEnded, slowEnded],
        [["quick:quick-1", "slow:slow-1"], ["quick:"], ["slow:"]],
      );
    }),
  );
});
