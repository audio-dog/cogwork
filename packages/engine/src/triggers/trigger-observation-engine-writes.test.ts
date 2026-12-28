import {
  keyOf,
  WorkflowActionArtifact,
  WorkflowActionPlanStep,
  WorkflowActionTarget,
  WorkItemId,
  WorkItemRef,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Struct from "effect/Struct";
import { TestClock } from "effect/testing";

import { CoordinationWrites, layer as coordinationWritesLayer } from "../coordination-writes";
import { IssueTracker, type ListedTrackerItem } from "../issue-tracker/issue-tracker";
import type { WorkspaceIssueTrackerBinding } from "../projector";
import { emptyService } from "../source-control";
import { admission, plan, requirements, step, workspace } from "../workflow-action-plan-fixtures";
import { executeAndReadWrittenItems } from "../workflow-action-plan-written-items";
import { trackerTriggerSourceOf } from "./tracker-trigger-source";
import { TriggerObservation, type TriggerObservationService } from "./trigger-observation";
import {
  issueHasLabelKey,
  makeWorkspaceObservation,
  notBlockedLabelDocument,
  selectedWorkspaceId,
  ungatedWorkspace,
} from "./trigger-observation-fixtures";

const issue = (id: string) =>
  WorkItemRef.cases.Issue.make({ workspace: selectedWorkspaceId, id: WorkItemId.make(id) });

const listed = (id: string, labels: ReadonlyArray<string>): ListedTrackerItem => ({
  id: WorkItemId.make(id),
  title: `Issue ${id}`,
  url: `https://github.com/acme/example/issues/${id.slice(1)}`,
  assignees: [],
  openBlockers: 0,
  priority: "medium",
  open: true,
  labels,
  createdAtMillis: 1_000,
});

const repositoryRead = (items: ReadonlyArray<ListedTrackerItem>) => ({
  targets: [{ target: "acme/example", items }],
  failures: [],
});

const undatedLabel = WorkItemId.make("#4");

const trackerOf = (items: Ref.Ref<ReadonlyArray<ListedTrackerItem>>) => ({
  openItemsChangedSince: () => Effect.succeed(repositoryRead([])),
  openItemsWithLabel: (_workspace: WorkspaceIssueTrackerBinding, label: string) =>
    Effect.map(Ref.get(items), (all) => repositoryRead(all.filter(({ labels }) => labels.includes(label)))),
  readItem: (_workspace: WorkspaceIssueTrackerBinding, id: WorkItemId) =>
    Effect.map(Ref.get(items), (all) => all.find((item) => item.id === id) ?? null),
  readTriggerProse: () => Effect.succeed({ body: "Body", comments: [] }),
  labelAppliedAt: (_workspace: WorkspaceIssueTrackerBinding, id: WorkItemId) =>
    Effect.succeed(id === undatedLabel ? null : 2_000),
  openBlockerIds: () => Effect.succeed([]),
  labelTimesAndBlockers: () => Effect.succeed(new Map()),
  listLabels: () => Effect.succeed([]),
});

const observeTracker = Effect.fn("EngineWritesTest.observeTracker")(function* (
  initial: ReadonlyArray<ListedTrackerItem>,
) {
  const items = yield* Ref.make(initial);
  const source = trackerTriggerSourceOf(
    "github",
    trackerOf(items),
    emptyService.openPullRequests,
    Effect.succeed({ workspaces: [ungatedWorkspace], failures: [] }),
    null,
  );
  const observed = yield* makeWorkspaceObservation({
    document: yield* notBlockedLabelDocument(issueHasLabelKey),
    workspace: ungatedWorkspace,
    sources: [source],
  });
  yield* TestClock.adjust("1 second");
  return { ...observed, items };
});

const offeredItems = (observation: TriggerObservationService) =>
  Effect.map(observation.eligible, (offered) => offered.map(({ event }) => keyOf(event.key)));

describe("Trigger observation after an engine write", () => {
  it.effect("offers the items the write made match and whose label it can date, without a poll", () =>
    Effect.gen(function* () {
      const { observation, items } = yield* observeTracker([listed("#1", []), listed("#3", [])]);
      assert.deepStrictEqual(yield* offeredItems(observation), []);

      yield* Ref.set(items, [
        listed("#1", ["ready-for-agent"]),
        listed("#2", ["ready-for-agent"]),
        listed("#3", ["needs-triage"]),
        Struct.assign(listed("#4", ["ready-for-agent"]), { changedAtMillis: 1_000 }),
      ]);
      yield* observation.readNow([issue("#1"), issue("#2"), issue("#3"), issue("#4")]);
      yield* TestClock.adjust("1 second");
      yield* Effect.yieldNow;

      assert.deepStrictEqual((yield* offeredItems(observation)).toSorted(), [
        keyOf(issue("#1")),
        keyOf(issue("#2")),
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect("offers an item again at once after Start over", () =>
    Effect.gen(function* () {
      const { observation, store, coordination } = yield* observeTracker([listed("#1", ["ready-for-agent"])]);
      const [match] = yield* observation.eligible;
      if (match === undefined) return assert.fail("expected the item to be offered");
      yield* store.complete(match, "acted");
      yield* (yield* CoordinationWrites).publish(issue("#1"));
      yield* TestClock.adjust("1 second");
      assert.deepStrictEqual(yield* offeredItems(observation), []);

      yield* observation.startOver(
        issue("#1"),
        coordination.startOver(issue("#1")).pipe(Effect.andThen(store.removeItem(keyOf(issue("#1"))))),
      );
      yield* TestClock.adjust("1 second");
      yield* Effect.yieldNow;

      assert.deepStrictEqual(yield* offeredItems(observation), [keyOf(issue("#1"))]);
    }).pipe(Effect.provide(coordinationWritesLayer), Effect.scoped),
  );
});

describe("Workflow action plan execution", () => {
  it.effect("reads now the issue the plan labelled and the issue it created", () =>
    Effect.gen(function* () {
      const read = yield* Ref.make<ReadonlyArray<string>>([]);
      const created = WorkItemId.make("#900");
      const createIssue = WorkflowActionPlanStep.make(
        Struct.assign(step(1, "github.create-issue"), {
          inputs: { issue_title: "Follow-up", issue_body: "Body" },
          target: WorkflowActionTarget.cases.NewIssue.make({
            workspace: workspace.config.id,
            app: workspace.config.issueTracker.type,
            issueTracker: workspace.config.issueTracker,
            repository: null,
          }),
        }),
      );
      const tracker = yield* IssueTracker;

      yield* executeAndReadWrittenItems(
        plan([
          WorkflowActionPlanStep.make(
            Struct.assign(step(0, "github.add-label"), {
              parameters: [{ id: "label", value: "ready-for-agent" }],
            }),
          ),
          createIssue,
        ]),
        admission,
      ).pipe(
        Effect.provideService(IssueTracker, {
          ...tracker,
          createIssue: (_workspace, input) =>
            Effect.succeed(
              WorkflowActionArtifact.make({
                kind: "IssueCreated",
                workspace: workspace.config.id,
                issue: created,
                url: "https://github.com/acme/example/issues/900",
                origin: input.origin,
              }),
            ),
        }),
        Effect.provideService(
          TriggerObservation,
          Struct.assign(TriggerObservation.defaultValue(), {
            readNow: (items: ReadonlyArray<WorkItemRef>) =>
              Ref.update(read, (current) => [...current, ...items.map(keyOf)]),
          }),
        ),
      );

      assert.deepStrictEqual((yield* Ref.get(read)).toSorted(), ["issue:repo:%23811", "issue:repo:%23900"]);
    }).pipe(Effect.provide(requirements)),
  );
});
