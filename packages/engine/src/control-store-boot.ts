import { DatabaseSync } from "node:sqlite";

import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import type { PlatformError } from "effect/PlatformError";
import * as Predicate from "effect/Predicate";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import lockfile, { type LockOptions } from "proper-lockfile";

import { messageOf } from "./control-store-rows";
import * as controlStoreSchema from "./control-store-schema";
import * as SqliteSchema from "./sqlite-schema";
import * as threadStoreSchema from "./thread-store-schema";

export class ControlStoreBootError extends Data.TaggedError("ControlStoreBootError")<{
  readonly message: string;
}> {}
export class ControlStoreInUse extends Data.TaggedError("ControlStoreInUse")<{
  readonly storePath: string;
}> {
  override get message() {
    return `Another cogwork daemon holds the Control store at ${this.storePath}`;
  }
}
class ControlStoreRenameDiff extends Data.TaggedError("ControlStoreRenameDiff")<{
  readonly message: string;
}> {}

type ControlStoreSchemaStatements = Effect.Effect<
  ReadonlyArray<string>,
  ControlStoreBootError | ControlStoreRenameDiff,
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

const maximumBackupAge = Duration.days(30);

const walBackupFailure = (cause: unknown) =>
  new ControlStoreBootError({
    message: `Control store WAL preparation failed: ${messageOf(cause)}`,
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
// The desktop host waits 10 seconds for a new daemon's socket (wait-for-socket.ts), so the stale
// window plus the wait below must stay under it.
const daemonLockStaleMillis = 5_000;
const daemonLockOptions = {
  realpath: false,
  retries: 0,
  stale: daemonLockStaleMillis,
  update: 1_000,
} satisfies LockOptions;
// A daemon killed without its exit handlers leaves a lock that turns stale only after the stale
// window, so a restart right after that crash waits the window out instead of refusing.
const daemonLockWait = () =>
  Schedule.spaced("500 millis").pipe(
    Schedule.upTo({ duration: daemonLockStaleMillis + 2_000 }),
    Schedule.tap(({ attempt }) =>
      attempt === 1
        ? Effect.logWarning("waiting for another daemon to release the Control store")
        : Effect.void,
    ),
  );
const additiveSchemaStatementPatterns = [
  /^CREATE\s+TABLE\s+/i,
  /^CREATE\s+(?:UNIQUE\s+)?INDEX\s+/i,
  /^ALTER\s+TABLE\s+(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|\S+)\s+ADD(?:\s+COLUMN)?\s+/i,
];

const databaseFileFailure = (operation: string) => (cause: unknown) =>
  new ControlStoreBootError({
    message: `Control store database ${operation} failed: ${messageOf(cause)}`,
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
  if (error.reason === "rename-shaped") return new ControlStoreRenameDiff({ message: error.message });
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
  return yield* SqliteSchema.statements({ ...controlStoreSchema, ...threadStoreSchema }).pipe(
    Effect.mapError(schemaDiffError),
  );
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

const missingFileRealPath = Effect.fn("ControlStore.missingFileRealPath")(function* (storePath: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.realPath(path.dirname(storePath));
  return path.join(directory, path.basename(storePath));
});

const missingStoreRealPath = Effect.fn("ControlStore.missingStoreRealPath")(function* (storePath: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  return yield* Effect.matchEffect(fs.readLink(storePath), {
    onFailure: () => missingFileRealPath(storePath),
    onSuccess: (target) => canonicalStorePath(path.resolve(path.dirname(storePath), target)),
  });
});

const canonicalStorePath = (
  storePath: string,
): Effect.Effect<string, PlatformError, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    return yield* fs
      .realPath(storePath)
      .pipe(Effect.catchReason("PlatformError", "NotFound", () => missingStoreRealPath(storePath)));
  });

const prepareLockPath = Effect.fn("ControlStore.prepareLockPath")(function* (storePath: string) {
  yield* prepareStoreDirectory(storePath);
  return yield* canonicalStorePath(storePath);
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

const backupStoreForRenameDiff = Effect.fn("ControlStore.backupStoreForRenameDiff")(function* (
  storePath: string,
  backupDirectory: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* ensureWalSidecarsAreAbsent(storePath);
  yield* fs.makeDirectory(backupDirectory, { recursive: true, mode: 0o700 });
  const timestamp = yield* Clock.currentTimeMillis;
  const reservationPath = yield* fs.makeTempDirectory({
    directory: backupDirectory,
    prefix: `${path.basename(storePath)}.${timestamp}.`,
  });
  const backupPath = `${reservationPath}.backup`;
  yield* fs.remove(reservationPath, { recursive: true });
  yield* fs.rename(storePath, backupPath);
  yield* Effect.logWarning("backed up rename-shaped Control store", { backupPath });
});

export const backupStoreForRenameDiffIfRequired = (
  storePath: string,
  backupDirectory: string,
  required: boolean,
) => {
  if (!required) return Effect.void;
  return backupStoreForRenameDiff(storePath, backupDirectory);
};

// A boot names a backup `<store name>.<epoch milliseconds>.<random>.backup`. The 13 digits keep a
// copy that a person named with a date, such as `control.db.20261201.mine.backup`.
const backupNameTail = /^\.(\d{13})\.[^.]+\.backup$/;

const isBackupMadeBefore = (name: string, storeName: string, cutoffMillis: number) => {
  if (!name.startsWith(storeName)) return false;
  const madeAtMillis = backupNameTail.exec(name.slice(storeName.length))?.[1];
  return madeAtMillis !== undefined && Number(madeAtMillis) < cutoffMillis;
};

export const removeExpiredBackups = Effect.fn("ControlStore.removeExpiredBackups")(
  function* (storePath: string, backupDirectory: string) {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const storeName = path.basename(storePath);
    const cutoffMillis = (yield* Clock.currentTimeMillis) - Duration.toMillis(maximumBackupAge);
    const names = yield* fs
      .readDirectory(backupDirectory)
      .pipe(Effect.catchReason("PlatformError", "NotFound", () => Effect.succeed([])));
    const expired = names.filter((name) => isBackupMadeBefore(name, storeName, cutoffMillis));
    if (expired.length === 0) return;
    yield* Effect.forEach(expired, (name) => fs.remove(path.join(backupDirectory, name)), {
      concurrency: 1,
      discard: true,
    });
    yield* Effect.logInfo("removed expired Control store backups", { backupDirectory, backups: expired });
  },
  Effect.catch((error) => Effect.logWarning("Control store backup removal failed", { error })),
);

const failOnCompromise =
  (compromised: Deferred.Deferred<never, ControlStoreBootError>, lockName: string) => (error: Error) =>
    Deferred.doneUnsafe(
      compromised,
      Effect.fail(
        new ControlStoreBootError({
          message: `Control store ${lockName} lock was compromised: ${messageOf(error)}`,
        }),
      ),
    );

const acquireSchemaPreflightLock = (storePath: string) =>
  Effect.gen(function* () {
    const canonicalPath = yield* prepareLockPath(storePath);
    const compromised = yield* Deferred.make<never, ControlStoreBootError>();
    const release = yield* Effect.tryPromise({
      try: () =>
        lockfile.lock(canonicalPath, {
          ...schemaPreflightLockOptions,
          onCompromised: failOnCompromise(compromised, "schema"),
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

const isLockHeld = Schema.is(Schema.Struct({ code: Schema.Literal("ELOCKED") }));

const attemptDaemonLock = (
  storePath: string,
  canonicalPath: string,
  compromised: Deferred.Deferred<never, ControlStoreBootError>,
) =>
  Effect.tryPromise({
    try: () =>
      // proper-lockfile keys its in-process registry by this path, not by the lock directory, so
      // the daemon lock must not share `canonicalPath` with the schema preflight lock.
      lockfile.lock(`${canonicalPath}.daemon`, {
        ...daemonLockOptions,
        onCompromised: failOnCompromise(compromised, "daemon"),
      }),
    catch: (error) =>
      isLockHeld(error)
        ? new ControlStoreInUse({ storePath })
        : new ControlStoreBootError({ message: `Control store daemon lock failed: ${messageOf(error)}` }),
  });

const lockDaemon = (
  storePath: string,
  canonicalPath: string,
  compromised: Deferred.Deferred<never, ControlStoreBootError>,
) =>
  attemptDaemonLock(storePath, canonicalPath, compromised).pipe(
    Effect.retry({ schedule: daemonLockWait(), while: Predicate.isTagged("ControlStoreInUse") }),
  );

const releaseDaemonLock = (release: () => Promise<void>) =>
  Effect.tryPromise({ try: () => release(), catch: messageOf }).pipe(
    Effect.catch((message) => Effect.logWarning("Control store daemon lock release failed", { message })),
  );

export class DaemonLock extends Context.Service<
  DaemonLock,
  { readonly lost: Effect.Effect<never, ControlStoreBootError> }
>()("@cogwork/engine/control-store-boot/DaemonLock") {}

export const daemonLockLayer = (storePath: string) =>
  Layer.effect(
    DaemonLock,
    Effect.gen(function* () {
      const canonicalPath = yield* prepareLockPath(storePath);
      const compromised = yield* Deferred.make<never, ControlStoreBootError>();
      yield* Effect.acquireRelease(lockDaemon(storePath, canonicalPath, compromised), releaseDaemonLock, {
        interruptible: true,
      });
      return { lost: Deferred.await(compromised) };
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
