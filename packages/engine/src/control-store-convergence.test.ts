import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";
import { afterEach, vi } from "vitest";

import {
  ControlStoreLogProbe,
  controlStoreBackups,
  poke,
  pokeConvergedStore,
  query,
  storeAt,
  temporaryStore,
  withStore,
} from "./control-store-fixtures";

const pushSchemaMock = vi.hoisted(() => vi.fn<typeof import("drizzle-kit/payload/sqlite").pushSchema>());

vi.mock("drizzle-kit/payload/sqlite", () =>
  vi
    .importActual<typeof import("drizzle-kit/payload/sqlite")>("drizzle-kit/payload/sqlite")
    .then((actual) => {
      pushSchemaMock.mockImplementation(actual.pushSchema);
      return { ...actual, pushSchema: pushSchemaMock };
    }),
);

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

afterEach(() => pushSchemaMock.mockClear());

layer(NodeServices.layer)((it) => {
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

  it.effect("drops the per-item processed source revision column in place", () =>
    Effect.gen(function* () {
      const { dir, storePath } = yield* temporaryStore();
      const fs = yield* FileSystem.FileSystem;
      const keptRows = `SELECT
        (SELECT json_group_array(id) FROM workflows) AS workflows,
        (SELECT json_group_array(id) FROM workspaces) AS workspaces,
        (SELECT json_group_array(id) FROM connections) AS connections,
        (SELECT json_group_array(revision) FROM coordination_source_revisions) AS revisions`;
      yield* pokeConvergedStore(
        storePath,
        `ALTER TABLE coordination_source_revisions ADD COLUMN processed integer DEFAULT false NOT NULL;
         INSERT INTO workflows (id, principal, working_copy, working_revision, enabled)
         VALUES ('workflow-1', 'owner', '{}', 1, 1);
         INSERT INTO workspaces (id, name, checkout_path, issue_tracker, linear_history)
         VALUES ('workspace-1', 'kept', '/tmp/kept', '{}', 0);
         INSERT INTO coordination_items (work_item) VALUES ('item-1');
         INSERT INTO coordination_source_revisions (work_item, revision, processed) VALUES ('item-1', 'revision-1', 1);
         INSERT INTO connections (id, system, account, status)
         VALUES ('github/owner', 'github', 'owner', 'established');`,
      );
      const before = yield* query(storePath, keptRows);

      yield* convergeStore(storePath);

      assert.deepStrictEqual(controlStoreBackups(yield* fs.readDirectory(dir)), []);
      assert.deepStrictEqual(yield* query(storePath, keptRows), before);
      assert.isFalse(
        (yield* query(storePath, "PRAGMA table_info(coordination_source_revisions)")).some(
          (column) => column.name === "processed",
        ),
      );
    }),
  );

  it.effect("changes a column type while preserving existing rows", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* convergeStore(storePath);
      const [workspaceSchema] = yield* query(
        storePath,
        "SELECT replace(sql, '`linear_history` integer NOT NULL', '`linear_history` text NOT NULL') AS sql FROM sqlite_master WHERE name = 'workspaces'",
      );
      if (typeof workspaceSchema?.sql !== "string") return assert.fail("expected workspaces schema");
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
      const { dir, storePath } = yield* temporaryStore();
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

      assert.strictEqual(controlStoreBackups(yield* fs.readDirectory(dir)).length, 0);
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
});
