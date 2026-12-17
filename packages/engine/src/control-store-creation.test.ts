import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";

import { poke, query, storeAt, temporaryStore } from "./control-store-fixtures";

const schemaOf = (storePath: string) =>
  query(
    storePath,
    "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name",
  );

const expectedSchemaObjects = [
  { type: "index", name: "coordination_attempts_item_sequence" },
  { type: "index", name: "coordination_claim_events_by_action" },
  { type: "index", name: "coordination_claim_events_item_sequence" },
  { type: "index", name: "coordination_handbacks_item_sequence" },
  { type: "index", name: "coordination_parks_item_sequence" },
  { type: "index", name: "coordination_source_revisions_item_revision" },
  { type: "index", name: "coordination_source_revisions_item_sequence" },
  { type: "index", name: "run_events_at" },
  { type: "index", name: "runs_started_at" },
  { type: "index", name: "thread_index_newest" },
  { type: "index", name: "thread_index_thread" },
  { type: "index", name: "thread_log_offers_input" },
  { type: "index", name: "thread_turns_first" },
  { type: "index", name: "thread_turns_operation" },
  { type: "index", name: "trigger_admissions_item_revision_workflow_trigger" },
  { type: "index", name: "workflow_action_artifacts_lineage" },
  { type: "index", name: "workflow_action_artifacts_workspace_issue" },
  { type: "index", name: "workflow_action_plans_pending" },
  { type: "table", name: "connections" },
  { type: "table", name: "contribution_settings" },
  { type: "table", name: "coordination_attempts" },
  { type: "table", name: "coordination_claim_events" },
  { type: "table", name: "coordination_handbacks" },
  { type: "table", name: "coordination_items" },
  { type: "table", name: "coordination_parks" },
  { type: "table", name: "coordination_source_revisions" },
  { type: "table", name: "coordination_stacked_on" },
  { type: "table", name: "daemon_limits" },
  { type: "table", name: "harness_settings" },
  { type: "table", name: "operation_settings" },
  { type: "table", name: "plugin_installs" },
  { type: "table", name: "run_events" },
  { type: "table", name: "run_plans" },
  { type: "table", name: "runs" },
  { type: "table", name: "sessions" },
  { type: "table", name: "thread_index" },
  { type: "table", name: "thread_inputs" },
  { type: "table", name: "thread_log_hosts" },
  { type: "table", name: "thread_log_offers" },
  { type: "table", name: "thread_log_owners" },
  { type: "table", name: "thread_log_records" },
  { type: "table", name: "thread_log_snapshots" },
  { type: "table", name: "thread_turns" },
  { type: "table", name: "trigger_admissions" },
  { type: "table", name: "trigger_subscription_checkpoints" },
  { type: "table", name: "workflow_action_artifacts" },
  { type: "table", name: "workflow_action_plans" },
  { type: "table", name: "workflows" },
  { type: "table", name: "workspaces" },
];

const modeOf = (path: string) =>
  FileSystem.FileSystem.pipe(
    Effect.flatMap((fs) => fs.stat(path)),
    Effect.map((info) => (info.mode & 0o777).toString(8)),
  );

layer(NodeServices.layer)((it) => {
  it.effect("converges an empty store directly from the schema", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      const schema = yield* schemaOf(storePath);
      assert.deepStrictEqual(
        schema.map(({ type, name }) => ({ type, name })),
        expectedSchemaObjects,
      );
      const workspaces = schema.find(({ name }) => name === "workspaces");
      if (!Predicate.isString(workspaces?.sql)) return assert.fail("expected workspaces schema");
      assert.include(workspaces.sql, "`source_control` text");
      const runsStartedAt = schema.find(({ name }) => name === "runs_started_at");
      if (!Predicate.isString(runsStartedAt?.sql)) return assert.fail("expected runs_started_at schema");
      assert.include(runsStartedAt.sql, '"started_at" desc');
      const runs = schema.find(({ name }) => name === "runs");
      if (!Predicate.isString(runs?.sql)) return assert.fail("expected runs schema");
      assert.notInclude(runs.sql, "claim_disposition");
      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(yield* schemaOf(storePath), schema);
    }),
  );

  it.effect("creates the store directory before acquiring its schema lock", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const { dir } = yield* temporaryStore();
      const storePath = path.join(dir, "missing", "control.db");

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.strictEqual(yield* modeOf(path.dirname(storePath)), "700");
    }),
  );

  it.effect("keeps the store private, and takes an existing directory private with it", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { dir } = yield* temporaryStore();
      const home = path.join(dir, "home");
      yield* fs.makeDirectory(home, { recursive: true });
      yield* fs.chmod(home, 0o755);
      const storePath = path.join(home, "control.db");

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.strictEqual(yield* modeOf(home), "700");
      assert.strictEqual(yield* modeOf(storePath), "600");
    }),
  );

  it.effect("leaves a legacy run ledger beside the store alone", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { dir, storePath } = yield* temporaryStore();
      const legacyPath = path.join(dir, "runs.db");
      yield* poke(legacyPath, "CREATE TABLE runs (id TEXT PRIMARY KEY); INSERT INTO runs VALUES ('old')");

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(yield* query(storePath, "SELECT count(*) AS n FROM runs"), [{ n: 0 }]);
      assert.isTrue(yield* fs.exists(legacyPath));
    }),
  );
});
