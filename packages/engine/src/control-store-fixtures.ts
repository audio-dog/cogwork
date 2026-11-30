import { DatabaseSync } from "node:sqlite";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as MutableRef from "effect/MutableRef";
import * as Path from "effect/Path";

import { bootControlStoreLayer, ControlStore, type ControlStoreService } from "./control-store";

export const storeAt = (
  storePath: string,
  options: NonNullable<Parameters<typeof bootControlStoreLayer>[1]> = {},
) =>
  Effect.map(ControlStore, (store) =>
    store.health === "available"
      ? { health: store.health }
      : { health: store.health, message: store.message },
  ).pipe(Effect.provide(bootControlStoreLayer(storePath, options)));

export const withStore = <A, E, R>(
  storePath: string,
  use: (store: Extract<ControlStoreService, { readonly health: "available" }>) => Effect.Effect<A, E, R>,
) =>
  Effect.flatMap(ControlStore, (store) => {
    if (store.health === "unavailable") return Effect.die(new Error(store.message));
    return use(store);
  }).pipe(Effect.provide(bootControlStoreLayer(storePath)));

export const poke = (storePath: string, statements: string) =>
  Effect.acquireUseRelease(
    Effect.sync(() => new DatabaseSync(storePath)),
    (db) => Effect.sync(() => db.exec(statements)),
    (db) => Effect.sync(() => db.close()),
  );

export const pokeConvergedStore = (storePath: string, statements: string) =>
  withStore(storePath, () => poke(storePath, statements));

export const pokeRenameShapedStore = (storePath: string) =>
  pokeConvergedStore(
    storePath,
    `ALTER TABLE workspaces RENAME COLUMN source_control TO source_control_old;
     INSERT INTO workspaces (
       id, name, checkout_path, issue_tracker, source_control_old, linear_history
     ) VALUES ('workspace-1', 'kept', '/tmp/kept', '{}', 'original', 0);`,
  );

export const query = (storePath: string, sql: string) =>
  Effect.acquireUseRelease(
    Effect.sync(() => new DatabaseSync(storePath)),
    (db) => Effect.sync(() => db.prepare(sql).all()),
    (db) => Effect.sync(() => db.close()),
  );

export const temporaryStore = Effect.fn("test.temporaryStore")(function* (name = "control.db") {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const dir = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-control-store-" });
  return { dir, storePath: path.join(dir, name) };
});

export const schemaDiff = (sqlStatements: ReadonlyArray<string>) => ({
  sqlStatements: [...sqlStatements],
  hints: [],
  apply: () => Promise.resolve(),
});

type StructuredLog = ReturnType<typeof Logger.formatStructured.log>;

export class ControlStoreLogProbe extends Context.Service<
  ControlStoreLogProbe,
  {
    readonly entries: Effect.Effect<ReadonlyArray<StructuredLog>>;
    readonly logger: Logger.Logger<unknown, void>;
  }
>()("@cogwork/engine/control-store-fixtures/ControlStoreLogProbe") {
  static readonly layer = Layer.sync(ControlStoreLogProbe, () => {
    const entries = MutableRef.make<ReadonlyArray<StructuredLog>>([]);
    return {
      entries: Effect.sync(() => MutableRef.get(entries)),
      logger: Logger.make((options) =>
        MutableRef.update(entries, (current) => [...current, Logger.formatStructured.log(options)]),
      ),
    };
  });
}

export const controlStoreBackups = (names: ReadonlyArray<string>) =>
  names.filter((name) => name.startsWith("control.db.") && name.endsWith(".backup"));
