import { DatabaseSync } from "node:sqlite";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { TestClock } from "effect/testing";

import {
  controlStoreBackups,
  poke,
  pokeConvergedStore,
  pokeRenameShapedStore,
  query,
  storeAt,
  temporaryStore,
} from "./control-store-fixtures";

layer(NodeServices.layer)((it) => {
  it.effect("backs up a rename-shaped store and converges a fresh store", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { dir, storePath } = yield* temporaryStore();
      yield* pokeRenameShapedStore(storePath);

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      const backups = controlStoreBackups(yield* fs.readDirectory(dir));
      assert.strictEqual(backups.length, 1);
      const backupPath = path.join(dir, backups[0] ?? "missing");
      assert.deepStrictEqual(
        yield* query(backupPath, "SELECT id, name, source_control_old FROM workspaces"),
        [{ id: "workspace-1", name: "kept", source_control_old: "original" }],
      );
      assert.deepStrictEqual(yield* query(storePath, "SELECT id FROM workspaces"), []);
      assert.isTrue(
        (yield* query(storePath, "PRAGMA table_info(workspaces)")).some(
          (column) => column.name === "source_control",
        ),
      );
    }),
  );

  it.effect("leaves a rename-shaped store untouched when its WAL is active", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { dir, storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        "ALTER TABLE workspaces RENAME COLUMN source_control TO source_control_old",
      );
      const writer = yield* Effect.acquireRelease(
        Effect.sync(() => {
          const db = new DatabaseSync(storePath);
          db.exec(
            `PRAGMA journal_mode=WAL;
             PRAGMA wal_autocheckpoint=0;
             INSERT INTO workspaces (
               id, name, checkout_path, issue_tracker, source_control_old, linear_history
             ) VALUES ('workspace-1', 'kept', '/tmp/kept', '{}', 'original', 0);`,
          );
          return db;
        }),
        (db) => Effect.sync(() => db.close()),
      );

      assert.isTrue(yield* fs.exists(`${storePath}-wal`));
      const store = yield* storeAt(storePath);

      assert.strictEqual(store.health, "unavailable");
      assert.isTrue(store.health === "unavailable" && store.message.includes("WAL"));
      assert.isTrue(yield* fs.exists(storePath));
      assert.strictEqual(controlStoreBackups(yield* fs.readDirectory(dir)).length, 0);
      assert.deepStrictEqual(writer.prepare("SELECT id FROM workspaces").all(), [{ id: "workspace-1" }]);
    }),
  );

  it.effect("preserves an existing backup from the same timestamp", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { dir, storePath } = yield* temporaryStore();
      const existingBackupPath = `${storePath}.1234.backup`;
      yield* TestClock.setTime(1234);
      yield* poke(
        existingBackupPath,
        "CREATE TABLE evidence (value TEXT NOT NULL); INSERT INTO evidence VALUES ('first');",
      );
      yield* pokeConvergedStore(
        storePath,
        "ALTER TABLE workspaces RENAME COLUMN source_control TO source_control_old",
      );

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(yield* query(existingBackupPath, "SELECT value FROM evidence"), [
        { value: "first" },
      ]);
      assert.strictEqual(
        (yield* fs.readDirectory(dir)).filter(
          (name) => name.startsWith("control.db.1234") && name.endsWith(".backup"),
        ).length,
        2,
      );
    }),
  );
});
