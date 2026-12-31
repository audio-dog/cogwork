import {
  type IssueTrackerConfig,
  IssueTrackerType,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkItemId,
  WorkItemRef,
  WorkspaceConfig,
} from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient } from "../github/client";
import { jsonResponse, withFetchClient } from "../github/client-fixtures";
import { issueReadsOf } from "../github/host";
import {
  githubPullRequestEntries,
  githubPullRequestTriggerSourceOf,
} from "../github/pull-request-trigger-source";
import { pullClientLayer } from "../github/trigger-source-fixtures";
import { IssueTracker, IssueTrackerError, type TrackerItem } from "../issue-tracker";
import type { RegisteredWorkspace } from "../projects/projector";
import { WorkspaceRegistry } from "../projects/registry-service";
import { RequestCaller } from "../request-budget";
import { emptyService } from "../source-control";
import { trackerTriggerSourceOf } from "./tracker-trigger-source";
import { item, label, newCommentKey, tracker } from "./tracker-trigger-source-fixtures";
import { AssigneeGate, layer as assigneeGateLayer } from "./trigger-observation-assignees";
import {
  conditionStateOf,
  issueHasLabelKey,
  lineage,
  makeWorkspaceObservation,
  selectedDocument,
  selectedEvent,
  selectedTrackerItem,
  selectedWorkspace,
  selectedWorkspaceId,
  subscription,
  triggerId,
  ungatedWorkspace,
} from "./trigger-observation-fixtures";
import { Recheck } from "./trigger-source";

const workspaceTrackedBy = (issueTracker: IssueTrackerConfig): RegisteredWorkspace => ({
  ...selectedWorkspace,
  config: WorkspaceConfig.make({
    id: selectedWorkspaceId,
    displayName: "Test workspace",
    checkoutPath: "/repos/selected",
    issueTracker,
    linearHistory: false,
  }),
});
const teammateTrackerItem: TrackerItem = {
  ...selectedTrackerItem,
  id: WorkItemId.make("#3"),
  assignees: ["teammate"],
};
const linearTrackerItem: TrackerItem = {
  ...selectedTrackerItem,
  id: WorkItemId.make("FEL-157"),
  assignees: ["linear-owner"],
};
const ownedItem = item(1, { assignees: ["owner"] });
const trackerUnavailable = () =>
  Effect.fail(
    new IssueTrackerError({
      reason: "unavailable",
      retryable: false,
      message: "closing numbers are not Linear items",
    }),
  );
const linkedIssueId = WorkItemId.make("#7");
const repositoryWorkspace: RegisteredWorkspace = { ...selectedWorkspace, repository: "acme/example" };
const reviewCommentDocument = WorkflowDocument.make({
  ...selectedDocument,
  triggers: [
    {
      id: triggerId,
      entry: WorkflowCatalogKey.make("github.new-review-comment-from-person"),
      parameters: [],
      filters: [],
      start: subscription.operation,
    },
  ],
});
const observeReviewComments = Effect.fn("TriggerObservationTest.observeReviewComments")(function* (
  assignees: (itemId: WorkItemId) => Effect.Effect<ReadonlyArray<string>, IssueTrackerError>,
) {
  const client = yield* Effect.provide(GitHubClient, pullClientLayer());
  const source = githubPullRequestTriggerSourceOf(
    client,
    Effect.succeed({ workspaces: [repositoryWorkspace], failures: [] }),
  );
  const observation = yield* makeWorkspaceObservation({
    document: reviewCommentDocument,
    sources: [source],
    workspace: repositoryWorkspace,
    observedItems: [],
    assignees,
  });
  yield* Effect.yieldNow;
  return observation;
});
const linkedIssueAnswering = (status: number) =>
  vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({ message: "Not Found" }, status)));
const pullRequestGateCases = [
  {
    case: "admits a pull request whose closing reference names an allowlisted item outside the snapshot",
    options: {
      observedItems: [selectedTrackerItem],
      assignees: (itemId: WorkItemId) => Effect.succeed(itemId === "#5" ? ["owner"] : []),
    },
    pullRequest: { author: "teammate", headRef: "feature", closingIssueNumbers: [5] },
    admitted: true,
  },
  {
    case: "declines a pull request linked only to a teammate's item, even from an allowlisted author",
    options: { observedItems: [selectedTrackerItem, teammateTrackerItem] },
    pullRequest: { author: "owner", headRef: "3-fix", closingIssueNumbers: [] },
    admitted: false,
  },
  {
    case: "declines a pull request whose branch names a teammate's item outside the snapshot",
    options: {
      observedItems: [selectedTrackerItem],
      assignees: (itemId: WorkItemId) => Effect.succeed(itemId === "#42" ? ["teammate"] : []),
    },
    pullRequest: { author: "owner", headRef: "42-fix", closingIssueNumbers: [] },
    admitted: false,
  },
  {
    case: "admits an unlinked pull request from an allowlisted author",
    options: { observedItems: [selectedTrackerItem] },
    pullRequest: { author: "owner", headRef: "feature", closingIssueNumbers: [] },
    admitted: true,
  },
  {
    case: "declines an unlinked pull request from a teammate",
    options: { observedItems: [selectedTrackerItem] },
    pullRequest: { author: "teammate", headRef: "feature", closingIssueNumbers: [] },
    admitted: false,
  },
  {
    case: "declines a pull request event without ownership",
    options: {},
    pullRequest: undefined,
    admitted: false,
  },
  {
    case: "admits a pull request linked to a Linear item by its branch prefix, without reading closing numbers",
    options: {
      workspace: workspaceTrackedBy({
        type: IssueTrackerType.make("linear"),
        connectionId: "unbound",
        teams: ["FEL"],
        assigneeAllowlist: ["linear-owner"],
      }),
      observedItems: [linearTrackerItem],
      assignees: trackerUnavailable,
    },
    pullRequest: { author: "teammate", headRef: "fel-157-fix", closingIssueNumbers: [3] },
    admitted: true,
  },
  {
    case: "admits a pull request event without ownership when no allowlist is set",
    options: {
      workspace: workspaceTrackedBy({ type: IssueTrackerType.make("github"), connectionId: "unbound" }),
    },
    pullRequest: undefined,
    admitted: true,
  },
];

class BoundRepository extends Context.Service<BoundRepository, Ref.Ref<string>>()(
  "@cogwork/engine/triggers/trigger-observation-assignees.test/BoundRepository",
) {}
const boundWorkspaces = (boundRepository: Ref.Ref<string>) =>
  Effect.map(Ref.get(boundRepository), (repository) => ({
    workspaces: [{ ...selectedWorkspace, repository }],
    failures: [],
  }));
const rebindingRegistry = (boundRepository: Ref.Ref<string>) => ({
  state: boundWorkspaces(boundRepository),
  refresh: boundWorkspaces(boundRepository),
});
const rebindingGateLayer = () =>
  assigneeGateLayer.pipe(
    Layer.provide([
      Layer.effect(WorkspaceRegistry, Effect.map(BoundRepository, rebindingRegistry)),
      Layer.mock(IssueTracker, {
        observe: () => Effect.succeed([]),
        assignees: ({ repository }) => Effect.succeed(repository === "acme/old" ? ["owner"] : []),
      }),
    ]),
    Layer.provideMerge(Layer.effect(BoundRepository, Ref.make("acme/old"))),
  );
const linkedPullRequestPasses = () =>
  Effect.flatMap(AssigneeGate, (gate) =>
    gate.passesAssigneeGate({
      key: WorkItemRef.cases.PullRequest.make({ workspace: selectedWorkspaceId, number: 7 }),
      workspace: selectedWorkspaceId,
      pullRequest: { author: "teammate", headRef: "5-fix", closingIssueNumbers: [] },
    }),
  );

describe("TriggerObservation", () => {
  it.effect.each(pullRequestGateCases)("$case", ({ options, pullRequest, admitted }) =>
    Effect.gen(function* () {
      const { observation, scripted, observed } = yield* makeWorkspaceObservation(options);
      const changed = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("1 second"),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* scripted.emit({
        ...selectedEvent,
        key: WorkItemRef.cases.PullRequest.make({ workspace: selectedWorkspaceId, number: 7 }),
        revision: "pull-7",
        pullRequest,
      });
      yield* TestClock.adjust("1 second");
      const result = yield* Fiber.join(changed);

      assert.strictEqual(Option.isSome(result), admitted);
      assert.strictEqual(yield* Ref.get(observed), admitted ? 1 : 0);
    }).pipe(Effect.scoped),
  );

  it.effect(
    "fails the source while a pull request's linked issue is unreadable, then admits the same event",
    () =>
      Effect.gen(function* () {
        const rateLimited = yield* Ref.make(true);
        const { observation, assigneeReads, observed } = yield* observeReviewComments(() =>
          Effect.flatMap(Ref.get(rateLimited), (limited) =>
            limited
              ? Effect.fail(
                  new IssueTrackerError({
                    reason: "rate-limited",
                    retryable: true,
                    retryAfterMillis: 12_000,
                    message: "rate limit exceeded",
                  }),
                )
              : Effect.succeed(["owner"]),
          ),
        );

        assert.deepStrictEqual(yield* observation.health, [
          { source: "github", status: "failed", message: "rate limit exceeded" },
        ]);
        assert.deepStrictEqual(yield* observation.eligible, []);
        assert.strictEqual(yield* Ref.get(observed), 0);
        yield* Ref.set(rateLimited, false);
        yield* TestClock.adjust(11_999);
        yield* observation.refresh;
        assert.deepStrictEqual(yield* Ref.get(assigneeReads), [linkedIssueId]);
        yield* TestClock.adjust(1);
        yield* observation.refresh;
        yield* Effect.yieldNow;

        assert.deepStrictEqual(
          (yield* observation.eligible).map(({ event }) => event.revision),
          ["review-88"],
        );
        assert.deepStrictEqual(yield* observation.health, [
          { source: "github", status: "observing", message: null },
        ]);
      }).pipe(Effect.scoped),
  );

  it.effect.each([404, 410].map((status) => ({ status, fetch: linkedIssueAnswering(status) })))(
    "declines a pull request whose linked issue answers $status and keeps observing",
    ({ fetch }) =>
      Effect.gen(function* () {
        const tracker = issueReadsOf(yield* GitHubClient);
        const { observation, assigneeReads, observed } = yield* observeReviewComments((itemId) =>
          tracker
            .assignees(repositoryWorkspace, itemId)
            .pipe(Effect.provideService(RequestCaller, "run-critical")),
        );
        yield* Effect.promise(() => fetch.mock.results[0]?.value);
        yield* Effect.yieldNow;

        assert.deepStrictEqual(yield* Ref.get(assigneeReads), [linkedIssueId]);
        assert.deepStrictEqual(yield* observation.health, [
          { source: "github", status: "observing", message: null },
        ]);
        assert.deepStrictEqual(yield* observation.eligible, []);
        assert.strictEqual(yield* Ref.get(observed), 0);
      }).pipe(withFetchClient(fetch), Effect.scoped),
  );

  it.effect("admits an Issue only when the assignees on its event name an allowlisted identity", () =>
    Effect.gen(function* () {
      const { observation, scripted, assigneeReads, observed } = yield* makeWorkspaceObservation();
      const changed = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("1 second"),
        Effect.forkChild({ startImmediately: true }),
      );
      const { assignees: _owner, ...withoutAssignees } = selectedEvent;
      yield* scripted.emit({ ...selectedEvent, revision: "someone-else", assignees: ["someone-else"] });
      yield* scripted.emit({ ...selectedEvent, revision: "unassigned", assignees: [] });
      yield* scripted.emit({ ...withoutAssignees, revision: "without-assignees" });
      yield* scripted.emit({ ...selectedEvent, revision: "owner" });
      yield* TestClock.adjust("1 second");

      assert.isTrue(Option.isSome(yield* Fiber.join(changed)));
      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event }) => event.revision),
        ["owner"],
      );
      assert.strictEqual(yield* Ref.get(observed), 1);
      assert.deepStrictEqual(yield* Ref.get(assigneeReads), []);
    }).pipe(Effect.scoped),
  );

  it.effect("admits an Issue without reading assignees when the Workspace has no allowlist", () =>
    Effect.gen(function* () {
      const { observation, scripted, assigneeReads } = yield* makeWorkspaceObservation({
        workspace: ungatedWorkspace,
      });
      const changed = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("1 second"),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* scripted.emit(selectedEvent);
      yield* TestClock.adjust("1 second");

      assert.isTrue(Option.isSome(yield* Fiber.join(changed)));
      assert.deepStrictEqual(yield* Ref.get(assigneeReads), []);
    }).pipe(Effect.scoped),
  );

  it.effect(
    "releases a held condition when the allowlist drops its assignee, though the issue did not change",
    () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(1_000);
        const registryState = yield* Ref.make({ workspaces: [selectedWorkspace], failures: [] });
        const trackerSource = trackerTriggerSourceOf(
          "github",
          tracker({ labelled: [ownedItem] }),
          emptyService.openPullRequests,
          Ref.get(registryState),
          null,
        );
        const document = yield* Schema.decodeEffect(WorkflowDocument)({
          ...selectedDocument,
          triggers: [
            { id: triggerId, entry: issueHasLabelKey, parameters: label, start: subscription.operation },
          ],
        });
        const { observation } = yield* makeWorkspaceObservation({
          document,
          sources: [trackerSource],
          registry: { state: Ref.get(registryState), refresh: Ref.get(registryState) },
        });
        yield* TestClock.adjust("1 second");
        const beforeNarrowing = (yield* observation.eligible).map(({ event }) => event.revision);

        yield* Ref.set(registryState, {
          workspaces: [
            workspaceTrackedBy({
              type: IssueTrackerType.make("github"),
              connectionId: "unbound",
              assigneeAllowlist: ["teammate"],
            }),
          ],
          failures: [],
        });
        yield* observation.refresh;
        yield* TestClock.adjust("1 second");

        assert.deepStrictEqual(
          [beforeNarrowing, (yield* observation.eligible).map(({ event }) => event.revision)],
          [["label:needs-triage:1500"], []],
        );
      }).pipe(Effect.scoped),
  );

  it.effect.each([
    { entry: newCommentKey, revision: "comment:2:label:needs-triage" },
    { entry: issueHasLabelKey, revision: "label:needs-triage:1500" },
  ])(
    "admits an allowlisted Issue's $entry event while the assignee read is rate-limited",
    ({ entry, revision }) =>
      Effect.gen(function* () {
        yield* TestClock.setTime(1_000);
        const trackerSource = trackerTriggerSourceOf(
          "github",
          tracker({ changed: [ownedItem], labelled: [ownedItem] }),
          emptyService.openPullRequests,
          Effect.succeed({ workspaces: [selectedWorkspace], failures: [] }),
          null,
        );
        const document = yield* Schema.decodeEffect(WorkflowDocument)({
          ...selectedDocument,
          triggers: [{ id: triggerId, entry, parameters: label, start: subscription.operation }],
        });
        const { observation, assigneeReads } = yield* makeWorkspaceObservation({
          document,
          sources: [trackerSource],
          assignees: () =>
            Effect.fail(
              new IssueTrackerError({
                reason: "rate-limited",
                retryable: true,
                message: "rate limit exceeded",
              }),
            ),
        });
        yield* Effect.yieldNow;

        assert.deepStrictEqual(
          (yield* observation.eligible).map(({ event }) => event.revision),
          [revision],
        );
        assert.deepStrictEqual(yield* Ref.get(assigneeReads), []);
      }).pipe(Effect.scoped),
  );
  it.effect(
    "holds a held pull request at the claim check once its linked issue loses its allowlisted assignee",
    () =>
      Effect.gen(function* () {
        const checksFailedKey = WorkflowCatalogKey.make("github.pull-request-checks-failed");
        const linkedAssignees = yield* Ref.make<ReadonlyArray<string>>(["owner"]);
        const document = yield* Schema.decodeEffect(WorkflowDocument)({
          ...selectedDocument,
          triggers: [
            { id: triggerId, entry: checksFailedKey, parameters: [], start: subscription.operation },
          ],
        });
        const { observation, scripted } = yield* makeWorkspaceObservation({
          document,
          source: { id: "github", entries: githubPullRequestEntries },
          observedItems: [],
          assignees: () => Ref.get(linkedAssignees),
        });
        const checksFailed = conditionStateOf({
          ...selectedEvent,
          key: WorkItemRef.cases.PullRequest.make({ workspace: selectedWorkspaceId, number: 10 }),
          entry: checksFailedKey,
          revision: "checks:head-sha:test:failure",
        });
        yield* scripted.emit({
          ...checksFailed,
          pullRequest: { author: "teammate", headRef: "feature", closingIssueNumbers: [7] },
        });
        yield* TestClock.adjust("1 second");
        const [held] = yield* observation.eligible;
        if (held === undefined) return assert.fail("the owned pull request is not eligible");
        const whileOwned = yield* observation.recheck(held);

        yield* Ref.set(linkedAssignees, ["teammate"]);
        yield* TestClock.adjust("61 seconds");

        assert.deepStrictEqual(
          [whileOwned, yield* observation.recheck(held)],
          [
            Recheck.Matches({ workContext: undefined, stackSelection: undefined }),
            Recheck.Waiting({ reason: "no allowlisted assignee owns it now" }),
          ],
        );
      }).pipe(Effect.scoped),
  );

  it.effect("holds an issue of another person at the claim check when no source has its Trigger entry", () =>
    Effect.gen(function* () {
      const removedKey = WorkflowCatalogKey.make("schedule.removed");
      const document = WorkflowDocument.make({
        ...selectedDocument,
        triggers: selectedDocument.triggers.map((trigger) => ({ ...trigger, entry: removedKey })),
      });
      const { observation } = yield* makeWorkspaceObservation({ document });

      assert.deepStrictEqual(
        yield* observation.recheck({
          event: { ...selectedEvent, entry: removedKey, assignees: ["teammate"] },
          subscription: { ...subscription, entry: removedKey },
          lineage,
        }),
        Recheck.Waiting({ reason: "no allowlisted assignee owns it now" }),
      );
    }).pipe(Effect.scoped),
  );

  it.effect("reads a linked issue again after the repository of the Workspace changes", () =>
    Effect.gen(function* () {
      const beforeChange = yield* linkedPullRequestPasses();
      yield* Ref.set(yield* BoundRepository, "acme/new");

      assert.deepStrictEqual([beforeChange, yield* linkedPullRequestPasses()], [true, false]);
    }).pipe(Effect.provideService(RequestCaller, "maintenance"), Effect.provide(rebindingGateLayer())),
  );
});
