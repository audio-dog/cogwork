import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { TestClock } from "effect/testing";

import {
  controlStoreBackups,
  openDatabase,
  poke,
  pokeConvergedStore,
  pokeRenameDiffIntoStore,
  query,
  storeAt,
  temporaryStore,
} from "./control-store-fixtures";

layer(NodeServices.layer)((it) => {
  it.effect("moves a rename-shaped store to the backup folder and converges a fresh store", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { backupDirectory, storePath } = yield* temporaryStore();
      yield* pokeRenameDiffIntoStore(storePath);

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      const backups = controlStoreBackups(yield* fs.readDirectory(backupDirectory));
      assert.strictEqual(backups.length, 1);
      const backupPath = path.join(backupDirectory, backups[0] ?? "missing");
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

  it.effect("[DF-05] removes a backup that a boot made more than 30 days ago", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { backupDirectory, storePath } = yield* temporaryStore();
      const now = 1_800_000_000_000;
      const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
      const expired = path.join(backupDirectory, `control.db.${thirtyDaysAgo - 1}.Ab12Cd.backup`);
      const retained = path.join(backupDirectory, `control.db.${thirtyDaysAgo}.Ef34Gh.backup`);
      const namedByAPerson = path.join(backupDirectory, "control.db.before-upgrade.backup");
      const datedByAPerson = path.join(backupDirectory, "control.db.20260101.mine.backup");
      const backups = [expired, retained, namedByAPerson, datedByAPerson];
      yield* fs.makeDirectory(backupDirectory);
      yield* Effect.forEach(backups, (backup) => fs.writeFileString(backup, "backup"), {
        concurrency: 1,
        discard: true,
      });
      yield* TestClock.setTime(now);

      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(yield* Effect.filter(backups, (backup) => fs.exists(backup)), [
        retained,
        namedByAPerson,
        datedByAPerson,
      ]);
    }),
  );

  it.effect("leaves a rename-shaped store untouched when its WAL is active", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { backupDirectory, storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        "ALTER TABLE workspaces RENAME COLUMN source_control TO source_control_old",
      );
      const writer = yield* openDatabase(storePath);
      writer.exec(
        `PRAGMA journal_mode=WAL;
         PRAGMA wal_autocheckpoint=0;
         INSERT INTO workspaces (
           id, name, checkout_path, issue_tracker, source_control_old, linear_history
         ) VALUES ('workspace-1', 'kept', '/tmp/kept', '{}', 'original', 0);`,
      );

      assert.isTrue(yield* fs.exists(`${storePath}-wal`));
      const store = yield* storeAt(storePath);

      assert.strictEqual(store.health, "unavailable");
      assert.isTrue(store.health === "unavailable" && store.message.includes("WAL"));
      assert.isTrue(yield* fs.exists(storePath));
      assert.isFalse(yield* fs.exists(backupDirectory));
      assert.deepStrictEqual(writer.prepare("SELECT id FROM workspaces").all(), [{ id: "workspace-1" }]);
    }),
  );

  it.effect("preserves an existing backup from the same timestamp", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { backupDirectory, storePath } = yield* temporaryStore();
      const existingBackupPath = path.join(backupDirectory, "control.db.1234.backup");
      yield* TestClock.setTime(1234);
      yield* fs.makeDirectory(backupDirectory);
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
        (yield* fs.readDirectory(backupDirectory)).filter(
          (name) => name.startsWith("control.db.1234") && name.endsWith(".backup"),
        ).length,
        2,
      );
    }),
  );
});
