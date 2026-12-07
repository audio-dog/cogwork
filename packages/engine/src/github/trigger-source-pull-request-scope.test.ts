import { keyOf, WorkflowCatalogKey, WorkflowDocument, WorkItemId, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError } from "../issue-tracker";
import type { RegisteredWorkspace } from "../projector";
import {
  makeWorkspaceObservation,
  selectedDocument,
  selectedWorkspace,
  selectedWorkspaceId,
  subscription,
  triggerId,
  ungatedWorkspace,
} from "../trigger-observation-fixtures";
import { GitHubClient, type RawPull } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import { noStackedOn, pullClientLayer, pullDetail, trustedPull } from "./trigger-source-fixtures";

const gatedWorkspace: RegisteredWorkspace = { ...selectedWorkspace, repository: "acme/example" };
const allowlistFreeWorkspace: RegisteredWorkspace = { ...ungatedWorkspace, repository: "acme/example" };

const openPulls = (numbers: ReadonlyArray<number>): ReadonlyArray<RawPull> =>
  numbers.map((number) => ({
    ...trustedPull,
    number,
    headRef: `${number}-work`,
    closingIssueNumbers: [number],
  }));
const colonyPulls = Array.from({ length: 466 }, (_, index) => index + 1);

const eventually = (holds: Effect.Effect<boolean>) =>
  Effect.yieldNow.pipe(Effect.andThen(holds), Effect.repeat({ until: (held) => held, times: 1_000 }));

const observePulls = Effect.fn("PullRequestScopeTest.observePulls")(function* (options: {
  readonly workspace: RegisteredWorkspace;
  readonly pulls: ReadonlyArray<number>;
  readonly assignees: (itemId: WorkItemId) => Effect.Effect<ReadonlyArray<string>, IssueTrackerError>;
}) {
  const detailReads = yield* Ref.make<ReadonlyArray<number>>([]);
  const client = yield* Effect.provide(
    GitHubClient,
    pullClientLayer({
      listPulls: () => Effect.succeed([...openPulls(options.pulls)]),
      getPull: (_target, number) =>
        Ref.update(detailReads, (reads) => [...reads, number]).pipe(Effect.as(pullDetail(number, "clean"))),
    }),
  );
  const document = yield* Schema.decodeEffect(WorkflowDocument)({
    ...selectedDocument,
    triggers: [
      {
        id: triggerId,
        entry: WorkflowCatalogKey.make("github.pull-request-checks-failed"),
        parameters: [],
        start: subscription.operation,
      },
    ],
  });
  const { observation, assigneeReads } = yield* makeWorkspaceObservation({
    document,
    sources: [
      githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ workspaces: [options.workspace], failures: [] }),
        noStackedOn,
      ),
    ],
    workspace: options.workspace,
    observedItems: [],
    assignees: options.assignees,
  });
  return {
    observation,
    detailReads,
    assigneeReads,
    eligiblePulls: Effect.map(observation.eligible, (admissions) =>
      admissions.map(({ event }) => keyOf(event.key)),
    ),
  };
});

const pullKeys = (numbers: ReadonlyArray<number>) =>
  numbers.map((number) =>
    keyOf(WorkItemRef.cases.PullRequest.make({ workspace: selectedWorkspaceId, number })),
  );

describe("pull request detail reads", () => {
  it.effect.each([
    {
      case: "reads only the pull request whose linked Work item has an allowlisted assignee",
      workspace: gatedWorkspace,
      read: [7],
    },
    {
      case: "reads every trusted pull request in a Workspace with no allowlist",
      workspace: allowlistFreeWorkspace,
      read: colonyPulls,
    },
  ])("$case", ({ workspace, read }) =>
    Effect.gen(function* () {
      const { detailReads, eligiblePulls } = yield* observePulls({
        workspace,
        pulls: colonyPulls,
        assignees: (itemId) => Effect.succeed(itemId === "#7" ? ["owner"] : ["teammate"]),
      });
      yield* eventually(Effect.map(eligiblePulls, (eligible) => eligible.length === read.length));

      assert.deepStrictEqual(yield* Ref.get(detailReads), read);
      assert.deepStrictEqual(yield* eligiblePulls, pullKeys(read));
    }).pipe(Effect.scoped),
  );

  it.effect("reads and reports a pull request within two poll intervals of its Work item's assignment", () =>
    Effect.gen(function* () {
      const owned = yield* Ref.make<ReadonlyArray<string>>(["#8"]);
      const { detailReads, eligiblePulls } = yield* observePulls({
        workspace: gatedWorkspace,
        pulls: [7, 8],
        assignees: (itemId) =>
          Effect.map(Ref.get(owned), (items) => (items.includes(itemId) ? ["owner"] : ["teammate"])),
      });
      yield* eventually(Effect.map(eligiblePulls, (eligible) => eligible.length === 1));
      const beforeAssignment = yield* Ref.get(detailReads);

      yield* Ref.set(owned, ["#8", "#7"]);
      yield* TestClock.adjust("2 minutes");
      yield* eventually(Effect.map(eligiblePulls, (eligible) => eligible.length === 2));

      assert.deepStrictEqual(beforeAssignment, [8]);
      assert.deepStrictEqual(yield* eligiblePulls, pullKeys([8, 7]));
    }).pipe(Effect.scoped),
  );

  it.effect("reads every pull request while the tracker fails, and asks the tracker once per poll", () =>
    Effect.gen(function* () {
      const trackerAnswers = yield* Deferred.make<void>();
      const trackerDown = new IssueTrackerError({
        reason: "unavailable",
        retryable: false,
        message: "tracker down",
      });
      const { detailReads, assigneeReads } = yield* observePulls({
        workspace: gatedWorkspace,
        pulls: [7, 8, 9],
        assignees: () => Deferred.await(trackerAnswers).pipe(Effect.flatMap(() => Effect.fail(trackerDown))),
      });
      yield* TestClock.adjust("90 seconds");
      yield* Deferred.succeed(trackerAnswers, undefined);
      yield* eventually(Effect.map(Ref.get(detailReads), (reads) => reads.length === 3));

      assert.deepStrictEqual(yield* Ref.get(detailReads), [7, 8, 9]);
      assert.deepStrictEqual([...new Set(yield* Ref.get(assigneeReads))], [WorkItemId.make("#7")]);
    }).pipe(Effect.scoped),
  );
});
