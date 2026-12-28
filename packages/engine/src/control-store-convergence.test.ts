import { afterEach, assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import {
  ControlStoreLogProbe,
  poke,
  pokeConvergedStore,
  query,
  storeAt,
  temporaryStore,
  withStore,
  pushSchemaMock,
  pushSchemaMockLayer,
} from "./control-store-fixtures";

const convergeStore = (storePath: string) => withStore(storePath, () => Effect.void);

const LoggedSchemaChanges = Schema.Array(
  Schema.Struct({
    classification: Schema.Literals(["additive", "destructive"]),
    statement: Schema.String,
  }),
);
const LoggedSchemaConvergence = Schema.Tuple([
  Schema.Literal("converging Control store schema"),
  Schema.Struct({ changes: LoggedSchemaChanges }),
]);

afterEach(() => pushSchemaMock.mockReset());

layer(pushSchemaMockLayer)((it) => {
  it.layer(ControlStoreLogProbe.layer)((it) => {
    it.effect("adds a column and table while preserving workspace and Operation settings", () =>
      Effect.gen(function* () {
        const { storePath } = yield* temporaryStore();
        const logProbe = yield* ControlStoreLogProbe;
        yield* pokeConvergedStore(
          storePath,
          `INSERT INTO workspaces (
           id, name, checkout_path, issue_tracker, mcp_skills, linear_history,
           worktree_link_paths, worktree_setup
         ) VALUES (
           'workspace-1', 'kept', '/tmp/kept', '{"type":"github","connectionId":"unbound"}',
           '[{"name":"linear","endpoint":"https://mcp.linear.app/mcp/readonly","auth":{"type":"credential-store"}}]', 0,
           '[".repos"]', '["pnpm install"]'
         );
         INSERT INTO operation_settings (setting, scope, workspace, value)
         VALUES
           ('harness', 'settings-profile', '', '"codex"'),
           ('model', 'settings-profile', '', '"openai/gpt-5"'),
           ('effort', 'settings-profile', '', '"high"');
         ALTER TABLE workspaces DROP COLUMN source_control;
         DROP TABLE connections;`,
        );
        const workspaceBefore = yield* query(
          storePath,
          `SELECT id, name, checkout_path, issue_tracker, mcp_skills, worktree_link_paths, worktree_setup
           FROM workspaces`,
        );
        const operationSettingsBefore = yield* query(
          storePath,
          `SELECT setting, scope, workspace, value
           FROM operation_settings
           ORDER BY setting`,
        );

        assert.deepStrictEqual(yield* storeAt(storePath).pipe(Effect.withLogger(logProbe.logger)), {
          health: "available",
        });
        assert.deepStrictEqual(
          yield* query(
            storePath,
            `SELECT id, name, checkout_path, issue_tracker, mcp_skills, worktree_link_paths, worktree_setup
             FROM workspaces`,
          ),
          workspaceBefore,
        );
        assert.deepStrictEqual(
          yield* query(
            storePath,
            `SELECT setting, scope, workspace, value
             FROM operation_settings
             ORDER BY setting`,
          ),
          operationSettingsBefore,
        );
        assert.isTrue(
          (yield* query(storePath, "PRAGMA table_info(workspaces)")).some(
            (column) => column.name === "source_control",
          ),
        );
        assert.deepStrictEqual(
          yield* query(
            storePath,
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'connections'",
          ),
          [{ name: "connections" }],
        );
        const convergenceLog = (yield* logProbe.entries)
          .map((entry) => entry.message)
          .find(Schema.is(LoggedSchemaConvergence));
        if (!convergenceLog) return assert.fail("expected convergence log");
        assert.isTrue(convergenceLog[1].changes.every((change) => change.classification === "additive"));
      }),
    );
  });

  it.effect("changes a column type while preserving existing rows", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* convergeStore(storePath);
      const [workspaceSchema] = yield* query(
        storePath,
        "SELECT replace(sql, '`linear_history` integer NOT NULL', '`linear_history` text NOT NULL') AS sql FROM sqlite_master WHERE name = 'workspaces'",
      );
      if (!Predicate.isString(workspaceSchema?.sql)) return assert.fail("expected workspaces schema");
      yield* poke(
        storePath,
        `PRAGMA foreign_keys = OFF;
         DROP TABLE workspaces;
         ${workspaceSchema.sql};
         INSERT INTO workspaces (id, name, checkout_path, issue_tracker, linear_history)
         VALUES ('workspace-1', 'kept', '/tmp/kept', '{}', '0');`,
      );
      assert.isTrue(
        (yield* query(storePath, "PRAGMA table_info(workspaces)")).some(
          (column) => column.name === "linear_history" && column.type === "TEXT",
        ),
      );

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(yield* query(storePath, "SELECT id, name, linear_history FROM workspaces"), [
        { id: "workspace-1", name: "kept", linear_history: 0 },
      ]);
      assert.isTrue(
        (yield* query(storePath, "PRAGMA table_info(workspaces)")).some(
          (column) => column.name === "linear_history" && column.type === "INTEGER",
        ),
      );
    }),
  );

  it.effect("preserves admissions while widening their identity", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* convergeStore(storePath);
      yield* poke(
        storePath,
        `DROP TABLE trigger_admissions;
         CREATE TABLE trigger_admissions (
           work_item TEXT NOT NULL,
           revision TEXT NOT NULL,
           payload TEXT NOT NULL,
           PRIMARY KEY (work_item, revision),
           CONSTRAINT trigger_admissions_payload_json CHECK (json_valid(payload))
         );
         INSERT INTO trigger_admissions (work_item, revision, payload)
         VALUES (
           'slack:T123:C123:900.000',
           '900.000',
           '{"subscription":{"workflow":"daily-summary","trigger":"schedule"}}'
         );`,
      );

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(
        yield* query(
          storePath,
          "SELECT work_item, revision, workflow, trigger, payload FROM trigger_admissions",
        ),
        [
          {
            work_item: "slack:T123:C123:900.000",
            revision: "900.000",
            workflow: "daily-summary",
            trigger: "schedule",
            payload: '{"subscription":{"workflow":"daily-summary","trigger":"schedule"}}',
          },
        ],
      );
    }),
  );

  it.effect("counts Run events and indexes admissions in place, and keeps every row", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        `DROP INDEX trigger_admissions_processed_item_without_prose;
         ALTER TABLE runs DROP COLUMN event_bytes;
         INSERT INTO sessions (id, workspace, harness, kind, handle, created_at)
         VALUES ('opaque', 'gh', 'cursor', 'opaque-handle', 'native', 0);
         INSERT INTO runs (
           id, workspace, work_item, operation, harness, session, status, started_at, ended_at, event_count
         ) VALUES
           ('finished', 'gh', '#1', 'triage', 'cursor', 'opaque', 'succeeded', 1, 1, 2),
           ('running', 'gh', '#2', 'triage', 'cursor', 'opaque', 'running', 1, NULL, 1);
         INSERT INTO run_events (run_id, seq, type, data, at)
         VALUES ('finished', 0, 'RUN_STARTED', '{}', 1),
                ('finished', 1, 'TEXT_MESSAGE_CONTENT', '"é"', 1),
                ('running', 0, 'RUN_STARTED', '{}', 1);
         INSERT INTO trigger_admissions (work_item, revision, payload, processed)
         VALUES ('issue:gh:%231', 'r1', '{"subscription":{"workflow":"w","trigger":"t"}}', 1),
                ('issue:gh:%232', 'r1', '{"subscription":{"workflow":"w","trigger":"t"}}', 0);`,
      );

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(
        yield* query(storePath, "SELECT id, event_count, event_bytes FROM runs ORDER BY id"),
        [
          { id: "finished", event_count: 2, event_bytes: 6 },
          { id: "running", event_count: 1, event_bytes: null },
        ],
      );
      assert.deepStrictEqual(yield* query(storePath, "SELECT count(*) AS count FROM run_events"), [
        { count: 3 },
      ]);
      assert.deepStrictEqual(
        yield* query(storePath, "SELECT work_item, processed FROM trigger_admissions ORDER BY work_item"),
        [
          { work_item: "issue:gh:%231", processed: 1 },
          { work_item: "issue:gh:%232", processed: 0 },
        ],
      );

      pushSchemaMock.mockClear();
      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      const diffs = yield* Effect.promise(() =>
        Promise.all(pushSchemaMock.mock.results.map(({ value }) => value)),
      );
      assert.deepStrictEqual(
        diffs.map(({ sqlStatements }) => sqlStatements),
        [[], []],
      );
    }),
  );

  it.effect("produces zero diff statements on the second boot after convergence", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.strictEqual(pushSchemaMock.mock.calls.length, 5);
    }),
  );

  it.layer(ControlStoreLogProbe.layer)((it) => {
    it.effect("drops a column and table while preserving surviving rows", () =>
      Effect.gen(function* () {
        const { storePath } = yield* temporaryStore();
        const logProbe = yield* ControlStoreLogProbe;
        yield* pokeConvergedStore(
          storePath,
          `ALTER TABLE workspaces ADD COLUMN legacy TEXT;
         INSERT INTO workspaces (id, name, checkout_path, issue_tracker, linear_history, legacy)
         VALUES ('workspace-1', 'kept', '/tmp/kept', '{}', 0, 'removed');
         CREATE TABLE extra_data (value TEXT NOT NULL);
         INSERT INTO extra_data (value) VALUES ('kept');`,
        );

        assert.deepStrictEqual(yield* storeAt(storePath).pipe(Effect.withLogger(logProbe.logger)), {
          health: "available",
        });
        assert.deepStrictEqual(yield* query(storePath, "SELECT id, name FROM workspaces"), [
          { id: "workspace-1", name: "kept" },
        ]);
        assert.isFalse(
          (yield* query(storePath, "PRAGMA table_info(workspaces)")).some(
            (column) => column.name === "legacy",
          ),
        );
        assert.deepStrictEqual(
          yield* query(
            storePath,
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'extra_data'",
          ),
          [],
        );
        const convergenceLog = (yield* logProbe.entries)
          .map((entry) => entry.message)
          .find(Schema.is(LoggedSchemaConvergence));
        if (!convergenceLog) return assert.fail("expected convergence log");
        const changes = convergenceLog[1].changes;
        assert.isTrue(
          changes.some(
            (change) => change.classification === "destructive" && change.statement.includes("extra_data"),
          ),
        );
        assert.isTrue(
          changes.some(
            (change) => change.classification === "destructive" && change.statement.includes("workspaces"),
          ),
        );
      }),
    );
  });

  it.effect("recreates a non-empty table that gains a required column", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        `ALTER TABLE plugin_installs DROP COLUMN principal;
         INSERT INTO plugin_installs (plugin_id, resolved_identity, installed_at_millis)
         VALUES ('plugin-1', 'identity', 1);`,
      );

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.isTrue(
        (yield* query(storePath, "PRAGMA table_info(plugin_installs)")).some(
          (column) => column.name === "principal",
        ),
      );
      assert.deepStrictEqual(yield* query(storePath, "SELECT plugin_id FROM plugin_installs"), []);
    }),
  );

  it.effect("drops the one-artifact-per-item index in place and keeps the stored artifacts", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { backupDirectory, storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        `DROP INDEX workflow_action_artifacts_workspace_issue;
         CREATE UNIQUE INDEX workflow_action_artifacts_issue ON workflow_action_artifacts (workspace, issue);
         INSERT INTO workflow_action_artifacts (root, write_key, workspace, issue, artifact)
         VALUES ('issue:repo:%23903', 'open', 'repo', '#943', '{}');`,
      );

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      yield* poke(
        storePath,
        `INSERT INTO workflow_action_artifacts (root, write_key, workspace, issue, artifact)
         VALUES ('issue:repo:%23943', 'push', 'repo', '#943', '{}');`,
      );

      assert.isFalse(yield* fs.exists(backupDirectory));
      assert.deepStrictEqual(
        yield* query(storePath, "SELECT write_key FROM workflow_action_artifacts ORDER BY write_key"),
        [{ write_key: "open" }, { write_key: "push" }],
      );
    }),
  );

  it.effect("restores a missing index without replacing the store", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { storePath } = yield* temporaryStore();
      yield* storeAt(storePath);
      yield* poke(storePath, "DROP INDEX run_events_at");

      assert.strictEqual((yield* storeAt(storePath)).health, "available");
      assert.deepStrictEqual(
        yield* query(
          storePath,
          "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'run_events_at'",
        ),
        [{ name: "run_events_at" }],
      );
      assert.isTrue(yield* fs.exists(storePath));
    }),
  );

  it.effect("replaces an index that became unique under the same name", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        `DROP INDEX run_events_at;
         CREATE UNIQUE INDEX run_events_at ON run_events (at);`,
      );

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      yield* poke(
        storePath,
        `INSERT INTO run_events (run_id, seq, type, data, at)
         VALUES ('run-1', 0, 'RUN_STARTED', '{}', 1000), ('run-1', 1, 'RUN_FINISHED', '{}', 1000);`,
      );

      assert.deepStrictEqual(yield* query(storePath, "SELECT seq FROM run_events ORDER BY seq"), [
        { seq: 0 },
        { seq: 1 },
      ]);
    }),
  );

  it.effect("drops a table and the table that references it while a row holds the reference", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        `CREATE TABLE legacy_owner (id TEXT PRIMARY KEY);
         CREATE TABLE legacy_owner_note (
           id TEXT PRIMARY KEY,
           owner TEXT NOT NULL REFERENCES legacy_owner (id)
         );
         INSERT INTO legacy_owner (id) VALUES ('owner-1');
         INSERT INTO legacy_owner_note (id, owner) VALUES ('note-1', 'owner-1');`,
      );

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(
        yield* query(
          storePath,
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('legacy_owner', 'legacy_owner_note')",
        ),
        [],
      );
    }),
  );
});
