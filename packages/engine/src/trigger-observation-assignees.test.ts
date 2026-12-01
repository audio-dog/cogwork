import { WorkflowDocument, WorkItemId, WorkspaceConfig } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError, type TrackerItem } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { makeTrackerTriggerSource } from "./tracker-trigger-source";
import { item, label, newCommentKey, tracker } from "./tracker-trigger-source-fixtures";
import {
  issueHasLabelKey,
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

const workspaceTrackedBy = (
  issueTracker: (typeof WorkspaceConfig.Encoded)["issueTracker"],
): RegisteredWorkspace => ({
  ...selectedWorkspace,
  config: Schema.decodeSync(WorkspaceConfig)({
    id: selectedWorkspaceId,
    displayName: "Test workspace",
    checkoutPath: "/repos/selected",
    issueTracker,
  }),
});
const teammateTrackerItem: TrackerItem = {
  ...selectedTrackerItem,
  id: Schema.decodeSync(WorkItemId)("#3"),
  assignees: ["teammate"],
};
const linearTrackerItem: TrackerItem = {
  ...selectedTrackerItem,
  id: Schema.decodeSync(WorkItemId)("FEL-157"),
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
      workspace: workspaceTrackedBy({ type: "linear", teams: ["FEL"], assigneeAllowlist: ["linear-owner"] }),
      observedItems: [linearTrackerItem],
      assignees: trackerUnavailable,
    },
    pullRequest: { author: "teammate", headRef: "fel-157-fix", closingIssueNumbers: [3] },
    admitted: true,
  },
  {
    case: "admits a pull request event without ownership when no allowlist is set",
    options: { workspace: workspaceTrackedBy({ type: "github" }) },
    pullRequest: undefined,
    admitted: true,
  },
];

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
        key: { _tag: "PullRequest", workspace: selectedWorkspaceId, number: 7 },
        revision: "pull-7",
        ...(pullRequest === undefined ? {} : { pullRequest }),
      });
      yield* TestClock.adjust("1 second");
      const result = yield* Fiber.join(changed);

      assert.strictEqual(Option.isSome(result), admitted);
      assert.strictEqual(yield* Ref.get(observed), admitted ? 1 : 0);
    }).pipe(Effect.scoped),
  );

  it.effect("admits an Issue only when the assignees on its event name an allowlisted identity", () =>
    Effect.gen(function* () {
      const { observation, scripted, assigneeReads, observed } = yield* makeWorkspaceObservation({
        assignees: () => Effect.die("the assignee gate read an Issue's assignees again"),
      });
      const changed = yield* observation.changes.pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("1 second"),
        Effect.forkChild({ startImmediately: true }),
      );
      const { assignees: _owner, ...unread } = selectedEvent;
      yield* scripted.emit({ ...selectedEvent, revision: "someone-else", assignees: ["someone-else"] });
      yield* scripted.emit({ ...selectedEvent, revision: "unassigned", assignees: [] });
      yield* scripted.emit({ ...unread, revision: "unread" });
      yield* scripted.emit({ ...selectedEvent, revision: "owner" });
      yield* TestClock.adjust("1 second");
      const result = yield* Fiber.join(changed);

      assert.deepStrictEqual(
        Option.map(result, (admissions) => admissions.map(({ event }) => event.revision)),
        Option.some(["owner"]),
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

  it.effect.each([
    { entry: newCommentKey, revision: "comment:2:label:needs-triage" },
    { entry: issueHasLabelKey, revision: "label:needs-triage:1500" },
  ])(
    "admits an allowlisted Issue's $entry event while the assignee read is rate-limited",
    ({ entry, revision }) =>
      Effect.gen(function* () {
        yield* TestClock.setTime(1_000);
        const trackerSource = makeTrackerTriggerSource(
          "github",
          tracker({ changed: [ownedItem], labelled: [ownedItem] }),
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
});
