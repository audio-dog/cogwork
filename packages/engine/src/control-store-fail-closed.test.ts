import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import { afterEach, vi } from "vitest";

import {
  controlStoreBackups,
  pokeConvergedStore,
  query,
  schemaDiff,
  storeAt,
  temporaryStore,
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

afterEach(() => pushSchemaMock.mockClear());

layer(NodeServices.layer)((it) => {
  it.effect("fails closed when the verification re-diff is not empty", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        `CREATE TABLE extra_data (value TEXT NOT NULL);
         INSERT INTO extra_data VALUES ('kept');`,
      );
      pushSchemaMock
        .mockResolvedValueOnce(schemaDiff(["DROP TABLE extra_data"]))
        .mockResolvedValueOnce(schemaDiff(["DROP TABLE extra_data"]))
        .mockResolvedValueOnce(schemaDiff(["ALTER TABLE convergence_probe ADD remaining TEXT"]));

      const store = yield* storeAt(storePath);

      assert.strictEqual(store.health, "unavailable");
      assert.isTrue(
        store.health === "unavailable" &&
          store.message.includes("ALTER TABLE convergence_probe ADD remaining TEXT"),
      );
      assert.deepStrictEqual(yield* query(storePath, "SELECT value FROM extra_data"), [{ value: "kept" }]);
    }),
  );

  it.effect("fails closed on an unexpected schema diff error and leaves the store untouched", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { dir, storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        `CREATE TABLE extra_data (value TEXT NOT NULL);
         INSERT INTO extra_data VALUES ('kept');`,
      );
      pushSchemaMock.mockRejectedValueOnce(new Error("unexpected converge failure"));

      const store = yield* storeAt(storePath);
      const backups = controlStoreBackups(yield* fs.readDirectory(dir));

      assert.strictEqual(store.health, "unavailable");
      assert.isTrue(store.health === "unavailable" && store.message.includes("unexpected converge failure"));
      assert.deepStrictEqual(yield* query(storePath, "SELECT value FROM extra_data"), [{ value: "kept" }]);
      assert.deepStrictEqual(
        yield* query(
          storePath,
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'extra_data'",
        ),
        [{ name: "extra_data" }],
      );
      assert.strictEqual(backups.length, 0);
    }),
  );

  it.effect("fails closed on a schema preflight defect and leaves the store untouched", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { dir, storePath } = yield* temporaryStore();
      yield* pokeConvergedStore(
        storePath,
        `CREATE TABLE extra_data (value TEXT NOT NULL);
         INSERT INTO extra_data VALUES ('kept');`,
      );
      pushSchemaMock.mockResolvedValueOnce({
        get sqlStatements(): string[] {
          throw new Error("unexpected preflight defect");
        },
        hints: [],
        apply: () => Promise.resolve(),
      });

      const store = yield* storeAt(storePath);
      const backups = controlStoreBackups(yield* fs.readDirectory(dir));

      assert.strictEqual(store.health, "unavailable");
      assert.isTrue(store.health === "unavailable" && store.message.includes("unexpected preflight defect"));
      assert.deepStrictEqual(yield* query(storePath, "SELECT value FROM extra_data"), [{ value: "kept" }]);
      assert.strictEqual(backups.length, 0);
    }),
  );
});
