import { DatabaseSync } from "node:sqlite";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { vi } from "@effect/vitest";
import * as DrizzleSqlite from "drizzle-kit/payload/sqlite";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as MutableRef from "effect/MutableRef";
import * as Path from "effect/Path";

import { bootControlStoreLayer, ControlStore, type ControlStoreService } from "./control-store";
import { PushSchema } from "./sqlite-schema";

type BootOptions = Omit<Parameters<typeof bootControlStoreLayer>[1], "backupDirectory">;

const backupDirectoryOf = (storePath: string) => `${storePath}.backups`;

const bootLayerAt = (storePath: string, options: BootOptions = {}) =>
  bootControlStoreLayer(storePath, { ...options, backupDirectory: backupDirectoryOf(storePath) });

export const storeAt = (storePath: string, options: BootOptions = {}) =>
  Effect.map(ControlStore, (store) =>
    store.health === "available"
      ? { health: store.health }
      : { health: store.health, message: store.message },
  ).pipe(Effect.provide(bootLayerAt(storePath, options)));

export const withStore = <A, E, R>(
  storePath: string,
  use: (store: Extract<ControlStoreService, { readonly health: "available" }>) => Effect.Effect<A, E, R>,
) =>
  Effect.flatMap(ControlStore, (store) =>
    store.health === "unavailable" ? Effect.die(new Error(store.message)) : use(store),
  ).pipe(Effect.provide(bootLayerAt(storePath)));

export const openDatabase = (storePath: string) =>
  Effect.sync(() => new DatabaseSync(storePath)).pipe(Effect.acquireDisposable);

export const poke = (storePath: string, statements: string) =>
  openDatabase(storePath).pipe(
    Effect.map((db) => db.exec(statements)),
    Effect.scoped,
  );

export const pokeConvergedStore = (storePath: string, statements: string) =>
  withStore(storePath, () => poke(storePath, statements));

export const pokeRenameDiffIntoStore = (storePath: string) =>
  pokeConvergedStore(
    storePath,
    `ALTER TABLE workspaces RENAME COLUMN source_control TO source_control_old;
     INSERT INTO workspaces (
       id, name, checkout_path, issue_tracker, source_control_old, linear_history
     ) VALUES ('workspace-1', 'kept', '/tmp/kept', '{}', 'original', 0);`,
  );

export const query = (storePath: string, sql: string) =>
  openDatabase(storePath).pipe(
    Effect.map((db) => db.prepare(sql).all()),
    Effect.scoped,
  );

export const temporaryStore = Effect.fn("test.temporaryStore")(function* (name = "control.db") {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const dir = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-control-store-" });
  const storePath = path.join(dir, name);
  return { dir, storePath, backupDirectory: backupDirectoryOf(storePath) };
});

export const schemaDiff = (sqlStatements: ReadonlyArray<string>) => ({
  sqlStatements: [...sqlStatements],
  hints: [],
  apply: () => Promise.resolve(),
});

type StructuredLog = ReturnType<typeof Logger.formatStructured.log>;

const makeLogProbe = () => {
  const entries = MutableRef.make<ReadonlyArray<StructuredLog>>([]);
  return {
    entries: Effect.sync(() => entries.current),
    logger: Logger.make((options) =>
      MutableRef.update(entries, (current) => [...current, Logger.formatStructured.log(options)]),
    ),
  };
};

export class ControlStoreLogProbe extends Context.Service<
  ControlStoreLogProbe,
  {
    readonly entries: Effect.Effect<ReadonlyArray<StructuredLog>>;
    readonly logger: Logger.Logger<unknown, void>;
  }
>()("@cogwork/engine/control-store-fixtures/ControlStoreLogProbe") {
  static readonly layer = Layer.sync(ControlStoreLogProbe, makeLogProbe);
}

export const controlStoreBackups = (names: ReadonlyArray<string>) =>
  names.filter((name) => name.startsWith("control.db.") && name.endsWith(".backup"));

export const pushSchemaMock = vi.fn<typeof DrizzleSqlite.pushSchema>(DrizzleSqlite.pushSchema);

export const pushSchemaMockLayer = Layer.merge(NodeServices.layer, Layer.succeed(PushSchema, pushSchemaMock));
