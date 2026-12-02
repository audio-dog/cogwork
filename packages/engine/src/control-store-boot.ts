import { DatabaseSync } from "node:sqlite";

import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Data from "effect/Data";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import lockfile, { type LockOptions } from "proper-lockfile";

import { messageOf } from "./control-store-rows";
import * as controlStoreSchema from "./control-store-schema";
import * as SqliteSchema from "./sqlite-schema";

export class ControlStoreBootError extends Data.TaggedError("ControlStoreBootError")<{
  readonly message: string;
}> {}
class RenameShapedControlStoreDiff extends Data.TaggedError("RenameShapedControlStoreDiff")<{
  readonly message: string;
}> {}

type ControlStoreSchemaStatements = Effect.Effect<
  ReadonlyArray<string>,
  ControlStoreBootError | RenameShapedControlStoreDiff,
  SqlClient.SqlClient
>;
type ControlStoreSchemaChange = {
  readonly classification: "additive" | "destructive";
  readonly statement: string;
};

type WalCheckpoint = {
  readonly busy: number;
  readonly checkpointed: number;
  readonly log: number;
};

type SqliteJournalMode = {
  readonly journal_mode: string;
};

const PageCount = Schema.Struct({ page_count: Schema.Finite });

const walBackupFailure = (error: unknown) =>
  new ControlStoreBootError({
    message: `Control store WAL preparation failed: ${messageOf(error)}`,
  });

const schemaPreflightLockOptions = {
  realpath: false,
  retries: {
    retries: 200,
    factor: 1,
    minTimeout: 50,
    maxTimeout: 50,
    randomize: true,
  },
  stale: 5_000,
  update: 1_000,
} satisfies LockOptions;
const additiveSchemaStatementPatterns = [
  /^CREATE\s+TABLE\s+/i,
  /^CREATE\s+(?:UNIQUE\s+)?INDEX\s+/i,
  /^ALTER\s+TABLE\s+(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|\S+)\s+ADD(?:\s+COLUMN)?\s+/i,
];

const databaseFileFailure = (operation: string) => (error: unknown) =>
  new ControlStoreBootError({
    message: `Control store database ${operation} failed: ${messageOf(error)}`,
  });

const openDatabase = (storePath: string) =>
  Effect.try({
    try: () => new DatabaseSync(storePath),
    catch: databaseFileFailure("open"),
  });

const withDatabase = <A, E>(storePath: string, use: (database: DatabaseSync) => Effect.Effect<A, E>) =>
  Effect.acquireUseRelease(openDatabase(storePath), use, (database) =>
    Effect.try({
      try: () => database.close(),
      catch: databaseFileFailure("close"),
    }),
  );

const withDatabaseFile = <A>(storePath: string, operation: string, run: (database: DatabaseSync) => A) =>
  withDatabase(storePath, (database) =>
    Effect.try({
      try: () => run(database),
      catch: databaseFileFailure(operation),
    }),
  );

export const runDatabasePragma = Effect.fn("ControlStore.runDatabasePragma")(
  (storePath: string, statement: string) =>
    withDatabaseFile(storePath, "pragma", (database) => database.exec(statement)),
);

const decodePageCount = Schema.decodeUnknownEffect(PageCount);

export const initializeStoreFile = Effect.fn("ControlStore.initializeStoreFile")((storePath: string) =>
  withDatabase(storePath, (database) =>
    Effect.gen(function* () {
      const initializeFailure = databaseFileFailure("initialize");
      const row = yield* Effect.try({
        try: () => database.prepare("PRAGMA page_count;").get(),
        catch: initializeFailure,
      });
      const { page_count: pageCount } = yield* decodePageCount(row).pipe(Effect.mapError(initializeFailure));
      if (pageCount > 0) return;
      yield* Effect.try({
        try: () => database.exec("PRAGMA auto_vacuum=INCREMENTAL;"),
        catch: initializeFailure,
      });
    }),
  ),
);

const schemaDiffError = (error: SqliteSchema.SqliteSchemaDiffError) => {
  if (error.reason === "rename-shaped") return new RenameShapedControlStoreDiff({ message: error.message });
  return new ControlStoreBootError({ message: `Control store schema diff failed: ${error.message}` });
};

const classifySchemaStatement = (statement: string) =>
  ({
    classification: additiveSchemaStatementPatterns.some((pattern) => pattern.test(statement.trim()))
      ? "additive"
      : "destructive",
    statement,
  }) satisfies ControlStoreSchemaChange;

// SQLite rejects ADD COLUMN ... NOT NULL without a default even on an empty table, so the table is
// dropped and recreated from the schema; its rows are discarded, as ADR 0015 permits before release.
const tableGainingRequiredColumn = (statement: string) => {
  const table = /^ALTER\s+TABLE\s+`([^`]+)`\s+ADD\s/i.exec(statement.trim())?.[1];
  if (table === undefined || !/\bNOT\s+NULL\b/i.test(statement) || /\bDEFAULT\b/i.test(statement)) return [];
  return [table];
};

const isForeignKeysPragma = (statement: string) => /^PRAGMA\s+foreign_keys\s*=/i.test(statement.trim());

const disablesForeignKeys = (statement: string) =>
  /^PRAGMA\s+foreign_keys\s*=\s*OFF\s*;?$/i.test(statement.trim());

export const controlStoreSchemaStatements = Effect.fn("ControlStore.schemaStatements")(function* () {
  return yield* SqliteSchema.statements(controlStoreSchema).pipe(Effect.mapError(schemaDiffError));
});

export const convergeSchema = Effect.fn("ControlStore.convergeSchema")(function* (
  schemaStatements: ControlStoreSchemaStatements,
) {
  const sql = yield* SqlClient.SqlClient;
  const statements = yield* schemaStatements;
  if (statements.length === 0) return;
  const changes = statements.map(classifySchemaStatement);
  const resetTables = [...new Set(statements.flatMap(tableGainingRequiredColumn))];
  const transaction = sql.withTransaction(
    Effect.gen(function* () {
      yield* Effect.forEach(resetTables, (table) => sql.unsafe(`DROP TABLE \`${table}\`;`), {
        concurrency: 1,
        discard: true,
      });
      const pending = resetTables.length === 0 ? statements : yield* schemaStatements;
      yield* Effect.forEach(
        pending.filter((statement) => !isForeignKeysPragma(statement)),
        (statement) => sql.unsafe(statement),
        { concurrency: 1, discard: true },
      );
      const remaining = yield* schemaStatements;
      if (remaining.length === 0) return;
      return yield* new ControlStoreBootError({
        message: `Control store schema did not converge. Remaining statements:\n${remaining.join("\n")}`,
      });
    }),
  );
  yield* Effect.logInfo("converging Control store schema", { changes });
  if (resetTables.length > 0) {
    yield* Effect.logWarning("recreating Control store tables that gained a required column", {
      tables: resetTables,
    });
  }
  if (!statements.some(disablesForeignKeys)) return yield* transaction;
  return yield* Effect.acquireUseRelease(
    sql.unsafe("PRAGMA foreign_keys=OFF;"),
    () => transaction,
    () => sql.unsafe("PRAGMA foreign_keys=ON;"),
  );
});

// The directory has to exist, and be private, before the client opens the file inside it. `mode`
// applies only to a directory `makeDirectory` creates, so an existing one needs the explicit chmod.
export const prepareStoreDirectory = Effect.fn("ControlStore.prepareStoreDirectory")(function* (
  storePath: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.makeDirectory(path.dirname(storePath), { recursive: true, mode: 0o700 });
  yield* fs.chmod(path.dirname(storePath), 0o700);
});

export const prepareStoreForRenameBackup = Effect.fn("ControlStore.prepareStoreForRenameBackup")(
  function* () {
    const sql = yield* SqlClient.SqlClient;
    const [checkpoint] = yield* sql
      .unsafe<WalCheckpoint>("PRAGMA wal_checkpoint(TRUNCATE);")
      .pipe(Effect.mapError(walBackupFailure));
    const checkpointComplete = checkpoint?.busy === 0 && checkpoint.log === checkpoint.checkpointed;
    if (!checkpointComplete) {
      return yield* new ControlStoreBootError({
        message: "Control store WAL checkpoint did not complete before backup",
      });
    }
    const [journalMode] = yield* sql
      .unsafe<SqliteJournalMode>("PRAGMA journal_mode=DELETE;")
      .pipe(Effect.mapError(walBackupFailure));
    if (journalMode?.journal_mode === "delete") return;
    return yield* new ControlStoreBootError({
      message: "Control store WAL journal mode remained active before backup",
    });
  },
);

const ensureWalSidecarsAreAbsent = Effect.fn("ControlStore.ensureWalSidecarsAreAbsent")(function* (
  storePath: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const sidecars = [`${storePath}-wal`, `${storePath}-shm`];
  const remaining = yield* Effect.filter(sidecars, (path) => fs.exists(path));
  if (remaining.length === 0) return;
  return yield* new ControlStoreBootError({
    message: `Control store WAL sidecars remain before backup: ${remaining.join(", ")}`,
  });
});

const backupRenameShapedStore = Effect.fn("ControlStore.backupRenameShapedStore")(function* (
  storePath: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* ensureWalSidecarsAreAbsent(storePath);
  const timestamp = yield* Clock.currentTimeMillis;
  const reservationPath = yield* fs.makeTempDirectory({
    directory: path.dirname(storePath),
    prefix: `${path.basename(storePath)}.${timestamp}.`,
  });
  const backupPath = `${reservationPath}.backup`;
  yield* fs.remove(reservationPath, { recursive: true });
  yield* fs.rename(storePath, backupPath);
  yield* Effect.logWarning("backed up rename-shaped Control store", { backupPath });
});

export const backupStoreForRenameDiffIfRequired = (storePath: string, required: boolean) => {
  if (!required) return Effect.void;
  return backupRenameShapedStore(storePath);
};

const acquireSchemaPreflightLock = (storePath: string) =>
  Effect.gen(function* () {
    yield* prepareStoreDirectory(storePath);
    const compromised = yield* Deferred.make<never, ControlStoreBootError>();
    const release = yield* Effect.tryPromise({
      try: () =>
        lockfile.lock(storePath, {
          ...schemaPreflightLockOptions,
          onCompromised: (error) =>
            Deferred.doneUnsafe(
              compromised,
              Effect.fail(
                new ControlStoreBootError({
                  message: `Control store schema lock was compromised: ${messageOf(error)}`,
                }),
              ),
            ),
        }),
      catch: (error) =>
        new ControlStoreBootError({
          message: `Control store schema lock failed: ${messageOf(error)}`,
        }),
    });
    return { compromised, release };
  });

export const withSchemaPreflightLock = <A, E, R>(storePath: string, effect: Effect.Effect<A, E, R>) =>
  Effect.acquireUseRelease(
    acquireSchemaPreflightLock(storePath),
    ({ compromised }) => Effect.raceFirst(effect, Deferred.await(compromised)),
    ({ release }) =>
      Effect.tryPromise({
        try: () => release(),
        catch: (error) =>
          new ControlStoreBootError({
            message: `Control store schema lock release failed: ${messageOf(error)}`,
          }),
      }),
  );

export const bootFailureMessage = (cause: Cause.Cause<unknown>) => {
  if (!Cause.hasFails(cause)) return Cause.pretty(cause);
  return messageOf(Cause.squash(cause));
};

export const recoverSchemaPreflightFailure = (cause: Cause.Cause<unknown>) => {
  if (Cause.hasInterruptsOnly(cause)) return Effect.interrupt;
  return Effect.succeed(
    new ControlStoreBootError({
      message: `Control store schema preflight failed: ${bootFailureMessage(cause)}`,
    }),
  );
};
