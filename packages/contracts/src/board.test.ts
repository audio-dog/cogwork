import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Struct from "effect/Struct";

import { WorkspaceId } from "./base-schemas";
import { applyDaemonEvent, initialBoard, liveOnly, workspaceFailureState } from "./board";
import { ConnectionReadiness } from "./connection";
import { LocalContribution } from "./contribution";
import { ControlStore, SchedulerStats } from "./daemon";
import { DaemonEvent, ReadModelItem, WorkspaceState } from "./daemon-event";
import { HarnessReadiness, HarnessState } from "./harness";
import { RunSummary } from "./run";
import { defaultControlStore } from "./scheduler-defaults";
import { assertRejected } from "./schema-rejection-fixtures";
import { DefaultSettingLevel, SettingsProfileScope } from "./settings";

const decodeEvent = Schema.decodeUnknownEffect(DaemonEvent);
type DaemonEventFields<Tag extends DaemonEvent["_tag"]> = Omit<
  Extract<typeof DaemonEvent.Encoded, { readonly _tag: Tag }>,
  "_tag" | "emittedAtMillis"
>;
const event = <Tag extends DaemonEvent["_tag"]>(tag: Tag, fields: DaemonEventFields<Tag>) =>
  decodeEvent({ ...fields, _tag: tag, emittedAtMillis: 0 });
const ItemInput = Data.taggedEnum<typeof ReadModelItem.Encoded>();
const WorkspaceStateInput = Data.taggedEnum<typeof WorkspaceState.Encoded>();

const registered = (id: string) =>
  WorkspaceStateInput.Registered({
    id,
    displayName: id,
    checkoutPath: `/repos/${id}`,
    issueTracker: "github",
    record: {
      displayName: id,
      checkoutPath: `/repos/${id}`,
      issueTracker: { type: "github" },
      linearHistory: false,
    },
    contributions: [],
  });

const readyToMerge = (id: string, title: string) =>
  ItemInput.ReadyToMerge({
    id,
    title,
    url: null,
    pr: {
      number: Number(id.replace(/\D/g, "")) || 1,
      url: `https://example.test/pull/${id}`,
      checks: "passing",
      review: "ready",
      baseDivergence: "clean",
      waitingSinceMillis: 0,
    },
  });

const titleOf = (item: ReadModelItem | undefined) => item?.title ?? null;

const fold = <E>(events: ReadonlyArray<Effect.Effect<DaemonEvent, E>>) =>
  Effect.map(Effect.all(events, { concurrency: 1 }), (decoded) =>
    decoded.reduce(applyDaemonEvent, initialBoard),
  );

describe("applyDaemonEvent", () => {
  it.effect("keeps a failed workspace registration name in live state", () =>
    Effect.gen(function* () {
      const state = yield* Schema.decodeEffect(WorkspaceState)(
        workspaceFailureState({
          id: WorkspaceId.make("0198f16a-21d7-7000-8000-000000000001"),
          displayName: "Cogwork",
          source: "/repos/cogwork",
          message: "Workspace input is missing",
        }),
      );

      assert.strictEqual(WorkspaceState.guards.Failed(state) ? state.displayName : undefined, "Cogwork");
    }),
  );

  it.effect("requires emittedAtMillis on daemon events", () =>
    assertRejected(
      decodeEvent(Struct.omit(DaemonEvent.cases.SeedEnd.make({ emittedAtMillis: 0 }), ["emittedAtMillis"])),
      '["emittedAtMillis"]',
    ),
  );

  it.effect("records the latest read-model item per workspace and id", () =>
    Effect.gen(function* () {
      const board = yield* fold([
        event("ItemChanged", { workspace: "acme", item: readyToMerge("1", "First") }),
        event("ItemChanged", { workspace: "acme", item: readyToMerge("1", "Updated") }),
        event("ItemChanged", { workspace: "acme", item: readyToMerge("2", "Second") }),
      ]);

      assert.strictEqual(board.items.size, 2);
      const first = board.items.get("acme::1");
      assert.strictEqual(first?.item._tag, "ReadyToMerge");
      assert.strictEqual(titleOf(first?.item), "Updated");
      assert.strictEqual(first?.workspace, WorkspaceId.make("acme"));
    }),
  );

  it.effect("removes an item and leaves the rest of the board alone", () =>
    Effect.gen(function* () {
      const board = yield* fold([
        event("ItemChanged", { workspace: "acme", item: readyToMerge("1", "First") }),
        event("ItemChanged", { workspace: "acme", item: readyToMerge("2", "Second") }),
        event("ItemRemoved", { workspace: "acme", id: "1" }),
      ]);

      assert.strictEqual(board.items.size, 1);
      assert.isUndefined(board.items.get("acme::1"));
      assert.strictEqual(titleOf(board.items.get("acme::2")?.item), "Second");
    }),
  );

  it.effect("removes an item only in its own workspace", () =>
    Effect.gen(function* () {
      const board = yield* fold([
        event("ItemChanged", { workspace: "acme", item: readyToMerge("1", "Acme") }),
        event("ItemChanged", { workspace: "beta", item: readyToMerge("1", "Beta") }),
        event("ItemRemoved", { workspace: "acme", id: "1" }),
      ]);

      assert.strictEqual(board.items.size, 1);
      assert.isUndefined(board.items.get("acme::1"));
      assert.strictEqual(titleOf(board.items.get("beta::1")?.item), "Beta");
    }),
  );

  it.effect("removes the Runs of a started-over item and keeps other items' Runs", () =>
    Effect.gen(function* () {
      const runOf = (id: string, runWorkspace: string, workItem: string) =>
        event("RunChanged", {
          run: {
            id,
            workspace: runWorkspace,
            workItem,
            operation: "implement",
            harness: "cursor",
            branch: null,
            session: null,
            usage: null,
            status: "failed",
            startedAtMillis: 0,
            endedAtMillis: 1,
            eventCount: 0,
          } satisfies typeof RunSummary.Encoded,
        });

      const board = yield* fold([
        runOf("first", "acme", "issue:acme:%231"),
        runOf("second", "acme", "issue:acme:%231"),
        runOf("other-item", "acme", "issue:acme:%232"),
        runOf("other-workspace", "beta", "issue:acme:%231"),
        event("ItemStartedOver", { workspace: "acme", workItem: "issue:acme:%231" }),
      ]);

      assert.deepStrictEqual([...board.runs.keys()].toSorted(), ["other-item", "other-workspace"]);
    }),
  );

  it.effect("tolerates removing an item the board never had", () =>
    Effect.gen(function* () {
      const board = yield* fold([event("ItemRemoved", { workspace: "acme", id: "1" })]);
      assert.strictEqual(board.items.size, 0);
    }),
  );

  it.effect("leaves the board unchanged for the SeedEnd subscription-control event", () =>
    Effect.gen(function* () {
      const board = applyDaemonEvent(initialBoard, yield* event("SeedEnd", {}));

      assert.strictEqual(board, initialBoard);
    }),
  );

  it.effect("keeps only events after the SeedEnd boundary for live consumers", () =>
    Effect.gen(function* () {
      const events = yield* Effect.all(
        [
          event("ItemChanged", { workspace: "acme", item: readyToMerge("seed", "Seed") }),
          event("SeedEnd", {}),
          event("ItemChanged", { workspace: "acme", item: readyToMerge("live", "Live") }),
        ],
        { concurrency: 1 },
      );
      const live = yield* Stream.fromIterable(events).pipe(liveOnly, Stream.runCollect);

      assert.deepStrictEqual(
        [...live].map((event) => event._tag),
        ["ItemChanged"],
      );
    }),
  );

  it.effect("tracks the latest run summary and scheduler stats", () =>
    Effect.gen(function* () {
      const run = yield* Schema.decodeEffect(RunSummary)({
        id: "run-1",
        workspace: "acme",
        workItem: "1",
        operation: "implement",
        harness: "cursor",
        branch: null,
        session: null,
        usage: null,
        status: "running",
        startedAtMillis: 0,
        endedAtMillis: null,
        eventCount: 3,
      });
      const stats = yield* Schema.decodeEffect(SchedulerStats)({
        scheduling: "running",
        globalInFlight: 1,
        globalLimit: 4,
        perWorkspaceLimit: 4,
        dailyBudgetUsed: 2,
        dailyBudgetLimit: 10,
        perWorkspace: [{ id: "acme", inFlight: 1, limit: 3 }],
      });

      const board = yield* fold([
        event("RunChanged", { run }),
        event("SchedulerChanged", { scheduler: stats }),
      ]);

      assert.strictEqual(board.runs.get("run-1")?.status, "running");
      assert.strictEqual(board.scheduler?.globalInFlight, 1);
    }),
  );

  it.effect("tracks the latest whole Control store picture", () =>
    Effect.gen(function* () {
      const first = yield* Schema.decodeEffect(ControlStore)({
        daemonLimits: {
          globalConcurrency: 4,
          perWorkspaceConcurrency: 4,
          dailyBudget: 50,
          revision: 0,
        },
        operationSettings: [],
        connections: [],
        pluginInstalls: [],
        contributionSettings: [],
      });
      const next = yield* Schema.decodeEffect(ControlStore)({
        daemonLimits: {
          globalConcurrency: 8,
          perWorkspaceConcurrency: 3,
          dailyBudget: 20,
          revision: 1,
        },
        operationSettings: [
          {
            setting: "model",
            level: DefaultSettingLevel.make({}),
            scope: SettingsProfileScope.make({}),
            value: "anthropic/claude-sonnet-4-5",
          },
        ],
        connections: [],
        pluginInstalls: [],
        contributionSettings: [],
      });

      const board = yield* fold([
        event("ControlStoreChanged", { controlStore: first }),
        event("ControlStoreChanged", { controlStore: next }),
      ]);

      assert.deepStrictEqual(board.controlStore, next);
    }),
  );

  it.effect("leaves Connection state to Connection events when the Control store changes", () =>
    Effect.gen(function* () {
      const connected = yield* fold([
        event("ConnectionsChanged", {
          connections: {
            connections: [
              {
                system: "linear",
                connection: {
                  id: "linear/acme",
                  system: "linear",
                  account: "acme",
                  status: "established",
                },
                readiness: ConnectionReadiness.cases.Ready.make({}),
              },
            ],
          },
          danglingWorkspaces: [],
        }),
      ]);
      const revoked = applyDaemonEvent(
        connected,
        yield* event("ControlStoreChanged", {
          controlStore: {
            ...defaultControlStore,
            connections: [
              {
                id: "linear/acme",
                system: "linear",
                account: "acme",
                status: "revoked",
              },
            ],
          },
        }),
      );

      assert.deepStrictEqual(revoked.connections, connected.connections);
    }),
  );

  it.effect("replaces Plugin notices with the latest Plugin event", () =>
    Effect.gen(function* () {
      const board = yield* fold([
        event("PluginsChanged", {
          plugins: { plugins: [] },
          notices: ["GitHub remains connected."],
        }),
        event("PluginsChanged", { plugins: { plugins: [] }, notices: [] }),
      ]);

      assert.deepStrictEqual(board.plugins, { plugins: [] });
      assert.deepStrictEqual(board.pluginNotices, []);
    }),
  );

  it.effect("replaces the queue picture with the latest one", () =>
    Effect.gen(function* () {
      const queued = (place: number, workItem: string) => ({
        place,
        workspace: "acme",
        workItem,
        workflow: "coding",
        operation: "implement",
      });

      const board = yield* fold([
        event("QueueChanged", { queue: { queued: [queued(1, "#1"), queued(2, "#2")], waiting: [] } }),
        event("QueueChanged", { queue: { queued: [queued(1, "#3")], waiting: [] } }),
      ]);

      assert.deepStrictEqual(
        board.queue.queued.map(({ place, workItem }) => [place, workItem]),
        [[1, "#3"]],
      );
    }),
  );

  it.effect("tracks the latest cached Harness readiness", () =>
    Effect.gen(function* () {
      const readiness = yield* Schema.decodeEffect(HarnessReadiness)({
        checkedAtMillis: 12,
        harnesses: [
          {
            harness: "codex",
            enabled: true,
            version: "0.154.0",
            state: HarnessState.cases.Ready.make({}),
            diagnostics: ["Codex 0.155.0 is available."],
          },
        ],
      });

      const board = yield* fold([event("HarnessesChanged", { readiness })]);

      assert.deepStrictEqual(board.harnesses, readiness);
    }),
  );

  it.effect("keeps running runs and only the recent settled run window", () =>
    Effect.gen(function* () {
      const runs = Array.from({ length: 25 }, (_, index) =>
        event("RunChanged", {
          run: {
            id: `run-${index}`,
            workspace: "acme",
            workItem: "1",
            operation: "implement",
            harness: "cursor",
            branch: null,
            session: null,
            usage: null,
            status: "succeeded",
            startedAtMillis: index,
            endedAtMillis: index,
            eventCount: 0,
          } satisfies typeof RunSummary.Encoded,
        }),
      );
      const board = yield* fold([
        ...runs,
        event("RunChanged", {
          run: {
            id: "running",
            workspace: "acme",
            workItem: "1",
            operation: "implement",
            harness: "cursor",
            branch: null,
            session: null,
            usage: null,
            status: "running",
            startedAtMillis: 26,
            endedAtMillis: null,
            eventCount: 0,
          } satisfies typeof RunSummary.Encoded,
        }),
      ]);

      assert.strictEqual(board.runs.has("running"), true);
      assert.strictEqual(board.runs.has("run-0"), false);
      assert.strictEqual(board.runs.has("run-24"), true);
    }),
  );

  it.effect("records the latest workspace state per key, registered by id", () =>
    Effect.gen(function* () {
      const board = yield* fold([
        event("WorkspaceChanged", { workspace: registered("acme") }),
        event("WorkspaceChanged", {
          workspace: WorkspaceStateInput.Registered({
            id: "acme",
            displayName: "acme",
            checkoutPath: "/repos/acme",
            issueTracker: "linear",
            record: {
              displayName: "acme",
              checkoutPath: "/repos/acme",
              issueTracker: { type: "linear" },
              linearHistory: false,
            },
            contributions: [],
          }),
        }),
      ]);

      assert.strictEqual(board.workspaces.size, 1);
      const acme = board.workspaces.get("acme");
      assert.strictEqual(acme?._tag, "Registered");
      assert.strictEqual(acme && WorkspaceState.guards.Registered(acme) ? acme.issueTracker : null, "linear");
    }),
  );

  it.effect("folds Workspace input contribution offers into the registered workspace", () =>
    Effect.gen(function* () {
      const contribution = yield* Schema.decodeEffect(LocalContribution)({
        id: "local:repo/mcp/tools",
        authority: "local:repo",
        kind: "mcp-server",
        localName: "tools",
        file: "/repos/acme/.agents/mcp/tools.json",
      });
      const board = yield* fold([
        event("WorkspaceChanged", {
          workspace: {
            ...registered("acme"),
            contributions: [contribution],
          },
        }),
      ]);

      const acme = board.workspaces.get("acme");
      assert.deepStrictEqual(acme && WorkspaceState.guards.Registered(acme) ? acme.contributions : [], [
        contribution,
      ]);
    }),
  );

  it.effect("folds a failed workspace onto the board keyed by its source", () =>
    Effect.gen(function* () {
      const board = yield* fold([
        event("WorkspaceChanged", { workspace: registered("acme") }),
        event("WorkspaceChanged", {
          workspace: WorkspaceStateInput.Failed({ source: "broken.workspace.ts", message: "boom" }),
        }),
      ]);

      assert.strictEqual(board.workspaces.size, 2);
      const failed = board.workspaces.get("broken.workspace.ts");
      assert.strictEqual(failed?._tag, "Failed");
      assert.strictEqual(failed && WorkspaceState.guards.Failed(failed) ? failed.message : null, "boom");
    }),
  );

  it.effect("replaces workspace states under their minted identity", () =>
    Effect.gen(function* () {
      const failure = WorkspaceStateInput.Failed({ id: "acme", source: "/repos/acme", message: "boom" });
      const failed = yield* fold([
        event("WorkspaceChanged", { workspace: registered("acme") }),
        event("WorkspaceChanged", { workspace: failure }),
      ]);
      const recovered = applyDaemonEvent(
        failed,
        yield* event("WorkspaceChanged", { workspace: registered("acme") }),
      );

      assert.strictEqual(failed.workspaces.size, 1);
      assert.strictEqual(failed.workspaces.get("acme")?._tag, "Failed");
      assert.strictEqual(recovered.workspaces.size, 1);
      assert.strictEqual(recovered.workspaces.get("acme")?._tag, "Registered");
    }),
  );

  it.effect("removes a deregistered workspace and its items", () =>
    Effect.gen(function* () {
      const registeredBoard = yield* fold([
        event("WorkspaceChanged", { workspace: registered("acme") }),
        event("ItemChanged", {
          workspace: "acme",
          item: readyToMerge("#1", "Implement"),
        }),
      ]);

      const removed = applyDaemonEvent(
        registeredBoard,
        yield* event("WorkspaceRemoved", { workspace: "acme" }),
      );

      assert.strictEqual(removed.workspaces.size, 0);
      assert.strictEqual(removed.items.size, 0);
    }),
  );
});
