import { keyOf, WorkflowCatalogKey, WorkflowDocument, WorkItemId, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError, type TrackerItem } from "../issue-tracker";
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
import { GitHubClient, type GitHubClientService, type RawPull } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import { noStackedOn, pullClientLayer, pullDetail, trustedPull } from "./trigger-source-fixtures";

const gatedWorkspace: RegisteredWorkspace = { ...selectedWorkspace, repository: "acme/example" };
const allowlistFreeWorkspace: RegisteredWorkspace = { ...ungatedWorkspace, repository: "acme/example" };

const authorOf = (number: number) => `author-${number}`;

const openPulls = (numbers: ReadonlyArray<number>): ReadonlyArray<RawPull> =>
  numbers.map((number) => ({
    ...trustedPull,
    number,
    authorLogin: authorOf(number),
    headRef: `${number}-work`,
    closingIssueNumbers: [number],
  }));
const openPullNumbers = Array.from({ length: 500 }, (_, index) => index + 1);
const ownedPullNumbers = openPullNumbers.filter((number) => number % 40 === 0);

const trackerItem = (number: number, assignee: string): TrackerItem => ({
  id: WorkItemId.make(`#${number}`),
  title: `issue ${number}`,
  url: `https://github.com/acme/example/issues/${number}`,
  assignees: [assignee],
  openBlockers: 0,
  priority: "medium",
});
const listedItems = (numbers: ReadonlyArray<number>, owned: ReadonlyArray<number>) =>
  numbers.map((number) => trackerItem(number, owned.includes(number) ? "owner" : "teammate"));

const eventually = (holds: Effect.Effect<boolean>) =>
  Effect.yieldNow.pipe(Effect.andThen(holds), Effect.repeat({ until: (held) => held, times: 1_000 }));

const observePulls = Effect.fn("PullRequestScopeTest.observePulls")(function* (options: {
  readonly workspace: RegisteredWorkspace;
  readonly pulls: ReadonlyArray<number>;
  readonly listed: Effect.Effect<ReadonlyArray<TrackerItem>, IssueTrackerError>;
  readonly assignees?: (itemId: WorkItemId) => Effect.Effect<ReadonlyArray<string>, IssueTrackerError>;
  readonly client?: Partial<GitHubClientService>;
}) {
  const detailReads = yield* Ref.make<ReadonlyArray<number>>([]);
  const permissionReads = yield* Ref.make<ReadonlyArray<string>>([]);
  const client = yield* Effect.provide(
    GitHubClient,
    pullClientLayer({
      listPulls: () => Effect.succeed([...openPulls(options.pulls)]),
      collaboratorPermission: (_target, login) =>
        Ref.update(permissionReads, (logins) => [...logins, login]).pipe(Effect.as("write")),
      getPull: (_target, number) =>
        Ref.update(detailReads, (numbers) => [...numbers, number]).pipe(
          Effect.as(pullDetail(number, "clean")),
        ),
      ...options.client,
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
  const { observation } = yield* makeWorkspaceObservation({
    document,
    sources: [
      githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ workspaces: [options.workspace], failures: [] }),
        noStackedOn,
      ),
    ],
    workspace: options.workspace,
    observedItems: options.listed,
    assignees: options.assignees ?? (() => Effect.die("the source looked up one item's assignees")),
  });
  return {
    observation,
    detailReads,
    permissionReads,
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
      case: "reads the author and detail of only the pull requests whose linked Work item has an allowlisted assignee",
      workspace: gatedWorkspace,
      read: ownedPullNumbers,
    },
    {
      case: "reads the author and detail of every pull request in a Workspace with no allowlist",
      workspace: allowlistFreeWorkspace,
      read: openPullNumbers,
    },
  ])("$case", ({ workspace, read }) =>
    Effect.gen(function* () {
      const { detailReads, permissionReads, eligiblePulls } = yield* observePulls({
        workspace,
        pulls: openPullNumbers,
        listed: Effect.succeed(listedItems(openPullNumbers, ownedPullNumbers)),
      });
      yield* eventually(Effect.map(eligiblePulls, (eligible) => eligible.length === read.length));

      assert.deepStrictEqual(yield* Ref.get(detailReads), read);
      assert.deepStrictEqual(yield* Ref.get(permissionReads), read.map(authorOf));
      assert.deepStrictEqual(yield* eligiblePulls, pullKeys(read));
    }).pipe(Effect.scoped),
  );

  it.effect("reads a pull request whose linked Work item has assignees the gate does not hold yet", () =>
    Effect.gen(function* () {
      const { detailReads, eligiblePulls } = yield* observePulls({
        workspace: gatedWorkspace,
        pulls: [7, 8, 9],
        listed: Effect.succeed(listedItems([9], [])),
        assignees: (itemId) => Effect.succeed(itemId === "#7" ? ["owner"] : ["teammate"]),
      });
      yield* eventually(Effect.map(Ref.get(detailReads), (reads) => reads.length === 2));
      yield* eventually(Effect.map(eligiblePulls, (eligible) => eligible.length === 1));

      assert.deepStrictEqual(yield* Ref.get(detailReads), [7, 8]);
      assert.deepStrictEqual(yield* eligiblePulls, pullKeys([7]));
    }).pipe(Effect.scoped),
  );

  it.effect("reads and reports a pull request within two poll intervals of its Work item's assignment", () =>
    Effect.gen(function* () {
      const owned = yield* Ref.make<ReadonlyArray<number>>([8]);
      const { detailReads, eligiblePulls } = yield* observePulls({
        workspace: gatedWorkspace,
        pulls: [7, 8],
        listed: Effect.map(Ref.get(owned), (numbers) => listedItems([7, 8], numbers)),
      });
      yield* eventually(Effect.map(eligiblePulls, (eligible) => eligible.length === 1));
      const beforeAssignment = yield* Ref.get(detailReads);

      yield* Ref.set(owned, [8, 7]);
      yield* TestClock.adjust("2 minutes");
      yield* eventually(Effect.map(eligiblePulls, (eligible) => eligible.length === 2));

      assert.deepStrictEqual(beforeAssignment, [8]);
      assert.deepStrictEqual(yield* eligiblePulls, pullKeys([8, 7]));
    }).pipe(Effect.scoped),
  );

  it.effect(
    "reads every pull request while the tracker fails, and the source asks the tracker once per poll",
    () =>
      Effect.gen(function* () {
        const trackerAnswers = yield* Deferred.make<void>();
        const trackerReads = yield* Ref.make(0);
        const trackerDown = new IssueTrackerError({
          reason: "unavailable",
          retryable: false,
          message: "tracker down",
        });
        const { detailReads } = yield* observePulls({
          workspace: gatedWorkspace,
          pulls: [7, 8, 9],
          client: { listCheckRuns: () => Effect.succeed([]) },
          listed: Ref.update(trackerReads, (reads) => reads + 1).pipe(
            Effect.andThen(Deferred.await(trackerAnswers)),
            Effect.flatMap(() => Effect.fail(trackerDown)),
          ),
        });
        yield* TestClock.adjust("90 seconds");
        yield* Deferred.succeed(trackerAnswers, undefined);
        yield* eventually(Effect.map(Ref.get(detailReads), (reads) => reads.length === 3));

        assert.deepStrictEqual(yield* Ref.get(detailReads), [7, 8, 9]);
        assert.strictEqual(yield* Ref.get(trackerReads), 1);
      }).pipe(Effect.scoped),
  );
});
