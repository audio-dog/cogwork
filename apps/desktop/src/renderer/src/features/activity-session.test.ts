import {
  type AgUiEvent,
  DaemonEvent,
  ReadModelItem,
  RunSummary,
  WorkflowRecord,
  WorkflowWorkspaceSelection,
  WorkspaceState,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  ingestDaemonEvent,
  initialActivitySession,
  resetActivityFolds,
  unprocessedDaemonEvents,
} from "./activity-session";
import { previewMap } from "./run-activity";

const decodeEvent = Schema.decodeEffect(DaemonEvent);
const decodeRun = Schema.decodeEffect(RunSummary);
const decodeItem = Schema.decodeEffect(ReadModelItem);
const decodeWorkflow = Schema.decodeUnknownEffect(WorkflowRecord);
const ItemInput = Data.taggedEnum<typeof ReadModelItem.Encoded>();
const WorkspaceStateInput = Data.taggedEnum<typeof WorkspaceState.Encoded>();
const EventInput = Data.taggedEnum<typeof DaemonEvent.Encoded>();
const readyToMerge = (id: string, title: string) =>
  decodeItem(
    ItemInput.ReadyToMerge({
      id,
      title,
      pr: {
        number: 1,
        url: "https://example.test/pull/1",
        checks: "passing",
        review: "ready",
        baseDivergence: "clean",
        waitingSinceMillis: 0,
      },
    }),
  );

const run = (over: Partial<Parameters<typeof decodeRun>[0]> = {}) =>
  decodeRun({
    id: "run-1",
    workspace: "acme",
    workItem: "42",
    operation: "implement",
    harness: "cursor",
    branch: null,
    session: null,
    usage: null,
    status: "running",
    startedAtMillis: 100,
    endedAtMillis: null,
    eventCount: 0,
    ...over,
  });

const activity = (runId: string, agui: AgUiEvent & { type: string }) =>
  decodeEvent(
    EventInput.RunActivity({
      emittedAtMillis: 0,
      activity: {
        runId,
        workspace: "acme",
        workItem: "42",
        operation: "implement",
        seq: 0,
        atMillis: 0,
        correlation: { threadId: null, messageId: null, toolCallId: null },
        event: agui,
      },
    }),
  );

describe("activity session", () => {
  it.effect("keeps the Workflow view current through change and delete events", () =>
    Effect.gen(function* () {
      const workflow = yield* decodeWorkflow({
        id: "workflow-1",
        principal: "person",
        workingCopy: {
          name: "Shared Workflow",
          workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
          triggers: [],
          operations: [],
        },
        workingRevision: 1,
        publishedCopy: null,
        publishedRevision: null,
        enabled: false,
        diagnostics: [],
        readiness: [],
      });
      const changed = ingestDaemonEvent(
        initialActivitySession,
        yield* decodeEvent(EventInput.WorkflowChanged({ emittedAtMillis: 0, workflow })),
        1,
      );
      const removed = ingestDaemonEvent(
        changed,
        yield* decodeEvent(EventInput.WorkflowDeleted({ emittedAtMillis: 0, id: workflow.id })),
        2,
      );

      assert.deepStrictEqual(changed.workflows.get(workflow.id), workflow);
      assert.isFalse(removed.workflows.has(workflow.id));
    }),
  );

  it.effect("rebuilds folds from a reconnect seed while keeping each log event once", () =>
    Effect.gen(function* () {
      const seed = yield* decodeEvent(
        EventInput.ItemChanged({
          emittedAtMillis: 0,
          workspace: "acme",
          item: yield* readyToMerge("old", "Old"),
        }),
      );
      const seedEnd = yield* decodeEvent(EventInput.SeedEnd({ emittedAtMillis: 0 }));
      const live = yield* decodeEvent(EventInput.RunChanged({ emittedAtMillis: 0, run: yield* run() }));
      const replacement = yield* decodeEvent(
        EventInput.ItemChanged({
          emittedAtMillis: 0,
          workspace: "acme",
          item: yield* readyToMerge("new", "New"),
        }),
      );
      const first = [seed, seedEnd, live].reduce(
        (session, next) => ingestDaemonEvent(session, next, 1),
        initialActivitySession,
      );
      const reconnected = [seed, replacement, seedEnd].reduce(
        (session, next) => ingestDaemonEvent(session, next, 2),
        resetActivityFolds(first),
      );

      assert.isTrue(reconnected.board.items.has("acme::old"));
      assert.isTrue(reconnected.board.items.has("acme::new"));
      assert.strictEqual(reconnected.board.runs.size, 0);
      assert.deepStrictEqual(
        reconnected.log.map((row) => row.summary),
        ["42 · run running"],
      );
    }),
  );

  it.effect("names a registered and a deregistered workspace by display name", () =>
    Effect.gen(function* () {
      const id = "01a1a28e-b763-7ccb-9208-2b284d962dae";
      const events = [
        yield* decodeEvent(EventInput.SeedEnd({ emittedAtMillis: 0 })),
        yield* decodeEvent(
          EventInput.WorkspaceChanged({
            emittedAtMillis: 0,
            workspace: WorkspaceStateInput.Registered({
              id,
              displayName: "cogwork",
              checkoutPath: "/repos/cogwork",
              issueTracker: "github",
              record: {
                displayName: "cogwork",
                checkoutPath: "/repos/cogwork",
                issueTracker: { type: "github" },
                linearHistory: false,
              },
              contributions: [],
            }),
          }),
        ),
        yield* decodeEvent(
          EventInput.WorkspaceRemoved({ emittedAtMillis: 0, workspace: id, displayName: "cogwork" }),
        ),
      ];
      const session = events.reduce(
        (current, next, arrival) => ingestDaemonEvent(current, next, arrival),
        initialActivitySession,
      );

      assert.deepStrictEqual(session.log.map((row) => row.summary).toSorted(), [
        "cogwork deregistered",
        "cogwork registered · github",
      ]);
    }),
  );

  it.effect("refreshes Workflow inputs for live changes, not seed events", () =>
    Effect.gen(function* () {
      const changed = yield* decodeEvent(
        EventInput.WorkspaceRemoved({ emittedAtMillis: 0, workspace: "acme" }),
      );
      const seeded = ingestDaemonEvent(initialActivitySession, changed, 1);
      const live = ingestDaemonEvent(
        ingestDaemonEvent(seeded, yield* decodeEvent(EventInput.SeedEnd({ emittedAtMillis: 0 })), 2),
        changed,
        3,
      );

      assert.strictEqual(seeded.workflowInputsRevision, 0);
      assert.strictEqual(live.workflowInputsRevision, 1);
    }),
  );

  it.effect("releases a terminal run's preview scratch state", () =>
    Effect.gen(function* () {
      const withPreview = ingestDaemonEvent(
        initialActivitySession,
        yield* activity("run-1", { type: "TEXT_MESSAGE_CONTENT", delta: "hello" }),
        1,
      );
      const settled = ingestDaemonEvent(
        withPreview,
        yield* decodeEvent(
          EventInput.RunChanged({ emittedAtMillis: 0, run: yield* run({ status: "succeeded" }) }),
        ),
        2,
      );

      assert.deepStrictEqual(previewMap(withPreview.previews).get("run-1"), {
        label: "responding",
        text: "hello",
      });
      assert.isFalse(settled.previews.has("run-1"));
    }),
  );

  it.effect("does not recreate a terminal run's preview scratch state", () =>
    Effect.gen(function* () {
      const settled = ingestDaemonEvent(
        initialActivitySession,
        yield* decodeEvent(
          EventInput.RunChanged({ emittedAtMillis: 0, run: yield* run({ status: "succeeded" }) }),
        ),
        1,
      );
      const withLateActivity = ingestDaemonEvent(
        settled,
        yield* activity("run-1", { type: "TEXT_MESSAGE_CONTENT", delta: "late" }),
        2,
      );

      assert.isFalse(withLateActivity.previews.has("run-1"));
    }),
  );

  it.effect("does not re-fold an already processed daemon-event batch", () =>
    Effect.gen(function* () {
      const items = [yield* decodeEvent(EventInput.RunChanged({ emittedAtMillis: 0, run: yield* run() }))];

      assert.strictEqual(unprocessedDaemonEvents(null, items), items);
      assert.isNull(unprocessedDaemonEvents(items, items));
    }),
  );

  it.effect("mints a distinct row identity for identical arrivals", () =>
    Effect.gen(function* () {
      const duplicate = yield* decodeEvent(
        EventInput.ItemRemoved({ emittedAtMillis: 0, workspace: "acme", id: "42" }),
      );
      const session = [
        yield* decodeEvent(EventInput.SeedEnd({ emittedAtMillis: 0 })),
        duplicate,
        duplicate,
      ].reduce((current, next) => ingestDaemonEvent(current, next, 1), initialActivitySession);

      assert.strictEqual(new Set(session.log.map((row) => row.id)).size, 2);
    }),
  );
});
