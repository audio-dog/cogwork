import {
  type Connection,
  type ConnectionId,
  ContributionSettingUpdate,
  ControlStoreFailure,
  type ControlStore as ControlStorePicture,
  type DaemonLimitUpdate,
  defaultDaemonLimits,
  type HarnessName,
  OperationSettingUpdate,
  type PluginInstall,
  StaleControlStoreWrite,
} from "@cogwork/contracts";
import * as SqliteClient from "@effect/sql-sqlite-node/SqliteClient";
import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";

import {
  backupStoreForRenameDiffIfRequired,
  bootFailureMessage,
  ControlStoreBootError,
  controlStoreSchemaStatements,
  convergeSchema,
  initializeStoreFile,
  prepareStoreDirectory,
  prepareStoreForRenameBackup,
  recoverSchemaPreflightFailure,
  removeExpiredBackups,
  runDatabasePragma,
  withSchemaPreflightLock,
} from "./control-store-boot";
import {
  clearContributionSetting,
  clearOperationSetting,
  deleteDroppedContributionSettings,
  readPicture,
  readPluginInstalls,
  setContributionSetting,
  setDaemonLimitFailure,
  setOperationSetting,
  storeFailure,
  writeHarnessEnabled,
  writePluginInstall,
} from "./control-store-rows";

export const controlStoreWriteGateWaitDuration = Metric.timer(
  "cogwork_control_store_write_gate_wait_duration",
  { description: "Time spent waiting to enter the Control store write gate." },
);

type ControlStoreMutators<Picture> = {
  readonly setDaemonLimit: (
    update: DaemonLimitUpdate,
  ) => Effect.Effect<Picture, ControlStoreFailure | StaleControlStoreWrite>;
  readonly establishConnection: (connection: Connection) => Effect.Effect<Picture, ControlStoreFailure>;
  readonly revokeConnection: (connectionId: ConnectionId) => Effect.Effect<Picture, ControlStoreFailure>;
  readonly removeConnection: (connectionId: ConnectionId) => Effect.Effect<Picture, ControlStoreFailure>;
  readonly setHarnessEnabled: (
    harness: HarnessName,
    enabled: boolean,
  ) => Effect.Effect<Picture, ControlStoreFailure>;
  readonly updateOperationSettings: (
    updates: ReadonlyArray<OperationSettingUpdate>,
  ) => Effect.Effect<Picture, ControlStoreFailure>;
  readonly installPlugin: (
    record: PluginInstall,
    contributionIds: ReadonlyArray<string>,
    mcpServerIds: ReadonlyArray<string>,
  ) => Effect.Effect<Picture, ControlStoreFailure>;
  readonly uninstallPlugin: (pluginId: string) => Effect.Effect<Picture, ControlStoreFailure>;
  readonly updateContributionSetting: (
    update: ContributionSettingUpdate,
  ) => Effect.Effect<Picture, ControlStoreFailure>;
};

export type ControlStoreService = {
  readonly withWrite: <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;
} & (
  | (ControlStoreMutators<ControlStorePicture> & {
      readonly health: "available";
      readonly seed: ControlStorePicture;
      readonly picture: Effect.Effect<ControlStorePicture, ControlStoreFailure>;
    })
  | (ControlStoreMutators<never> & {
      readonly health: "unavailable";
      readonly message: string;
      readonly seed: null;
      readonly picture: Effect.Effect<never, ControlStoreFailure>;
    })
);
type ControlStoreClientOptions = Pick<SqliteClient.SqliteClientConfig, "busyTimeout">;
type ControlStoreBootOptions = ControlStoreClientOptions & { readonly backupDirectory: string };

type AutoVacuumMode = {
  readonly auto_vacuum: number;
};

type FreelistPageCount = {
  readonly freelist_count: number;
};

const maximumRunEventAge = Duration.days(30);
const maximumRunEventBytes = 256 * 1024 * 1024;
const maximumIncrementalVacuumPages = 4096;

export const readOnlyControlStoreClientLayer = (storePath: string) =>
  SqliteClient.layer({ filename: storePath, readonly: true, disableWAL: true });

export const readControlStore = Effect.fn("ControlStore.read")((storePath: string) =>
  Effect.flatMap(SqlClient.SqlClient, readPicture).pipe(
    Effect.provide(readOnlyControlStoreClientLayer(storePath)),
    Effect.scoped,
    Effect.catchCause((cause) =>
      Cause.hasInterruptsOnly(cause)
        ? Effect.interrupt
        : Effect.fail(storeFailure("read Control store")(Cause.squash(cause))),
    ),
  ),
);

const updateLimitRevision = (sql: SqlClient.SqlClient, update: DaemonLimitUpdate) => {
  if (update.key === "global-concurrency") {
    return sql<{ readonly revision: number }>`
      UPDATE daemon_limits
      SET global_concurrency = ${update.value}, revision = revision + 1
      WHERE id = 1 AND revision = ${update.expectedRevision}
      RETURNING revision
    `;
  }
  if (update.key === "per-workspace-concurrency") {
    return sql<{ readonly revision: number }>`
      UPDATE daemon_limits
      SET per_workspace_concurrency = ${update.value}, revision = revision + 1
      WHERE id = 1 AND revision = ${update.expectedRevision}
      RETURNING revision
    `;
  }
  return sql<{ readonly revision: number }>`
    UPDATE daemon_limits
    SET daily_budget = ${update.value}, revision = revision + 1
    WHERE id = 1 AND revision = ${update.expectedRevision}
    RETURNING revision
  `;
};

const makeAvailableControlStore = Effect.fn("ControlStore.makeAvailable")(function* () {
  const sql = yield* SqlClient.SqlClient;
  const writeGate = Semaphore.makeUnsafe(1);
  const picture = () => readPicture(sql).pipe(Effect.mapError(storeFailure("read Control store")));
  const seed: ControlStorePicture = yield* picture();
  const setDaemonLimit = Effect.fn("ControlStore.setDaemonLimit")(function* (update: DaemonLimitUpdate) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        const updated = yield* updateLimitRevision(sql, update);
        if (updated.length > 0) return yield* readPicture(sql);
        const actual = yield* readPicture(sql);
        return yield* StaleControlStoreWrite.make({
          expectedRevision: update.expectedRevision,
          actualRevision: actual.daemonLimits.revision,
        });
      }),
    );
  });
  const establishConnection = Effect.fn("ControlStore.establishConnection")(function* (
    connection: Connection,
  ) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        yield* sql`
          INSERT INTO connections (id, system, account, status)
          VALUES (${connection.id}, ${connection.system}, ${connection.account}, 'established')
          ON CONFLICT (id) DO UPDATE SET
            system = excluded.system,
            account = excluded.account,
            status = 'established'
        `;
        return yield* readPicture(sql);
      }),
    );
  });
  const revokeConnection = Effect.fn("ControlStore.revokeConnection")(function* (connectionId: ConnectionId) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        yield* sql`UPDATE connections SET status = 'revoked' WHERE id = ${connectionId}`;
        return yield* readPicture(sql);
      }),
    );
  });
  const removeConnection = Effect.fn("ControlStore.removeConnection")(function* (connectionId: ConnectionId) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        yield* sql`DELETE FROM connections WHERE id = ${connectionId}`;
        return yield* readPicture(sql);
      }),
    );
  });
  const setHarnessEnabled = Effect.fn("ControlStore.setHarnessEnabled")(function* (
    harness: HarnessName,
    enabled: boolean,
  ) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        yield* writeHarnessEnabled(sql, harness, enabled);
        return yield* readPicture(sql);
      }),
    );
  });
  const updateOperationSettings = Effect.fn("ControlStore.updateOperationSettings")(function* (
    updates: ReadonlyArray<OperationSettingUpdate>,
  ) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        yield* Effect.forEach(
          updates,
          (update) =>
            OperationSettingUpdate.match(update, {
              Set: ({ row }) => setOperationSetting(sql, row),
              Clear: ({ cell }) => clearOperationSetting(sql, cell),
            }),
          { concurrency: 1, discard: true },
        );
        return yield* readPicture(sql);
      }),
    );
  });
  const installPlugin = Effect.fn("ControlStore.installPlugin")(function* (
    record: PluginInstall,
    contributionIds: ReadonlyArray<string>,
    mcpServerIds: ReadonlyArray<string>,
  ) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        const current = yield* readPluginInstalls(sql);
        const prior = current.find((entry) => entry.pluginId === record.pluginId);
        if (prior?.resolvedIdentity === record.resolvedIdentity) return yield* readPicture(sql);
        yield* deleteDroppedContributionSettings(sql, record.pluginId, contributionIds);
        yield* writePluginInstall(sql, record);
        yield* Effect.forEach(
          mcpServerIds,
          (contribution) =>
            sql`
              INSERT OR IGNORE INTO contribution_settings (contribution, scope, workspace, enabled)
              VALUES (${contribution}, 'settings-profile', '', 1)
            `,
          { concurrency: 1, discard: true },
        );
        return yield* readPicture(sql);
      }),
    );
  });
  const uninstallPlugin = Effect.fn("ControlStore.uninstallPlugin")(function* (pluginId: string) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        yield* sql`DELETE FROM plugin_installs WHERE plugin_id = ${pluginId}`;
        yield* sql`DELETE FROM contribution_settings WHERE contribution LIKE ${`plugin:${pluginId}/%`}`;
        return yield* readPicture(sql);
      }),
    );
  });
  const updateContributionSetting = Effect.fn("ControlStore.updateContributionSetting")(function* (
    update: ContributionSettingUpdate,
  ) {
    return yield* sql.withTransaction(
      Effect.gen(function* () {
        yield* ContributionSettingUpdate.match(update, {
          Set: ({ row }) => setContributionSetting(sql, row),
          Clear: ({ cell }) => clearContributionSetting(sql, cell),
        });
        return yield* readPicture(sql);
      }),
    );
  });
  return {
    health: "available" as const,
    seed,
    picture: picture(),
    setDaemonLimit: (update: DaemonLimitUpdate) =>
      setDaemonLimit(update).pipe(Effect.mapError(setDaemonLimitFailure)),
    establishConnection: (connection: Connection) =>
      establishConnection(connection).pipe(Effect.mapError(storeFailure("establish Connection"))),
    revokeConnection: (connectionId: ConnectionId) =>
      revokeConnection(connectionId).pipe(Effect.mapError(storeFailure("revoke Connection"))),
    removeConnection: (connectionId: ConnectionId) =>
      removeConnection(connectionId).pipe(Effect.mapError(storeFailure("remove Connection"))),
    setHarnessEnabled: (harness: HarnessName, enabled: boolean) =>
      setHarnessEnabled(harness, enabled).pipe(Effect.mapError(storeFailure("set Harness enablement"))),
    updateOperationSettings: (updates: ReadonlyArray<OperationSettingUpdate>) =>
      updateOperationSettings(updates).pipe(Effect.mapError(storeFailure("update Operation settings"))),
    installPlugin: (
      record: PluginInstall,
      contributionIds: ReadonlyArray<string>,
      mcpServerIds: ReadonlyArray<string>,
    ) =>
      installPlugin(record, contributionIds, mcpServerIds).pipe(
        Effect.mapError(storeFailure("install Plugin")),
      ),
    uninstallPlugin: (pluginId: string) =>
      uninstallPlugin(pluginId).pipe(Effect.mapError(storeFailure("uninstall Plugin"))),
    updateContributionSetting: (update: ContributionSettingUpdate) =>
      updateContributionSetting(update).pipe(Effect.mapError(storeFailure("update contribution setting"))),
    withWrite: <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.acquireUseRelease(
        writeGate.take(1).pipe(Effect.trackDuration(controlStoreWriteGateWaitDuration)),
        () => effect,
        () => writeGate.release(1),
      ),
  };
});

export const retainRunEvents = Effect.fn("ControlStore.retainRunEvents")(function* (
  storePath: string,
  byteBudget = maximumRunEventBytes,
  vacuumPageBudget = maximumIncrementalVacuumPages,
) {
  const sql = yield* SqlClient.SqlClient;
  const now = yield* Clock.currentTimeMillis;
  const cutoff = now - Duration.toMillis(maximumRunEventAge);
  const eligible = sql`
    status IN ('succeeded', 'declined', 'failed', 'exhausted', 'interrupted', 'crashed')
    AND ended_at IS NOT NULL
    AND session IN (SELECT id FROM sessions WHERE kind = 'opaque-handle')
  `;
  yield* sql.withTransaction(
    Effect.gen(function* () {
      yield* sql`
        UPDATE runs
        SET event_bytes = (
          SELECT coalesce(sum(length(cast(data AS blob))), 0)
          FROM run_events
          WHERE run_id = runs.id
        )
        WHERE event_bytes IS NULL AND ${eligible}
      `;
      const pruned = yield* sql`
        WITH eligible_runs AS (
          SELECT id, started_at, ended_at, event_bytes
          FROM runs
          WHERE event_bytes > 0 AND ${eligible}
        ),
        size_candidates AS (
          SELECT
            id,
            sum(event_bytes) OVER (
              ORDER BY ended_at DESC, started_at DESC, id DESC
              ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
            ) AS newest_bytes
          FROM eligible_runs
          WHERE ended_at >= ${cutoff}
        ),
        prunable_runs AS (
          SELECT id FROM eligible_runs WHERE ended_at < ${cutoff}
          UNION
          SELECT id FROM size_candidates WHERE newest_bytes > ${byteBudget}
        )
        UPDATE runs
        SET event_count = 0, event_bytes = 0, events_pruned_at = ${now}
        WHERE id IN (SELECT id FROM prunable_runs)
        RETURNING id
      `;
      if (pruned.length === 0) return;
      yield* sql`
        DELETE FROM run_events
        WHERE run_id IN (
          SELECT id FROM runs WHERE events_pruned_at = ${now}
        )
      `;
    }),
  );
  const [autoVacuum] = yield* sql.unsafe<AutoVacuumMode>("PRAGMA auto_vacuum;");
  if (autoVacuum?.auto_vacuum !== 2) return;
  const [freelist] = yield* sql.unsafe<FreelistPageCount>("PRAGMA freelist_count;");
  if ((freelist?.freelist_count ?? 0) === 0) return;
  yield* sql.unsafe("PRAGMA wal_checkpoint(TRUNCATE);");
  yield* runDatabasePragma(storePath, `PRAGMA incremental_vacuum(${vacuumPageBudget});`);
});

const seedDaemonLimits = Effect.fn("ControlStore.seedDaemonLimits")(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    INSERT OR IGNORE INTO daemon_limits (
      id,
      global_concurrency,
      per_workspace_concurrency,
      daily_budget,
      revision
    ) VALUES (
      1,
      ${defaultDaemonLimits.globalConcurrency},
      ${defaultDaemonLimits.perWorkspaceConcurrency},
      ${defaultDaemonLimits.dailyBudget},
      ${defaultDaemonLimits.revision}
    )
  `;
});

const boot = Effect.fn("ControlStore.boot")(function* (storePath: string) {
  const fs = yield* FileSystem.FileSystem;
  yield* fs.chmod(storePath, 0o600);
  yield* convergeSchema(controlStoreSchemaStatements());
  yield* seedDaemonLimits();
  yield* retainRunEvents(storePath);
});

export const controlStoreClientLayer = (storePath: string, options: ControlStoreClientOptions = {}) =>
  Layer.unwrap(
    Effect.map(prepareStoreDirectory(storePath), () =>
      SqliteClient.layer({
        filename: storePath,
        busyTimeout: options.busyTimeout,
      }),
    ),
  );

export const setConnectionReadOnly = Effect.fn("ControlStore.setConnectionReadOnly")(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`PRAGMA query_only = ON`;
});

const prepareSchemaFallback = Effect.fn("ControlStore.prepareSchemaFallback")(
  (storePath: string, options: ControlStoreBootOptions) =>
    withSchemaPreflightLock(
      storePath,
      Effect.andThen(
        initializeStoreFile(storePath),
        Effect.scoped(
          controlStoreSchemaStatements().pipe(
            Effect.as(false),
            Effect.catchTag("ControlStoreRenameDiff", () => Effect.as(prepareStoreForRenameBackup(), true)),
            Effect.provide(controlStoreClientLayer(storePath, options)),
          ),
        ).pipe(
          Effect.flatMap((requiresBackup) =>
            backupStoreForRenameDiffIfRequired(storePath, options.backupDirectory, requiresBackup),
          ),
          Effect.andThen(removeExpiredBackups(storePath, options.backupDirectory)),
          Effect.andThen(initializeStoreFile(storePath)),
          Effect.as<ControlStoreBootError | null>(null),
        ),
      ),
    ).pipe(Effect.catchCause(recoverSchemaPreflightFailure)),
);

const unavailable = (message: string): ControlStoreService => {
  const failure = ControlStoreFailure.make({ operation: "open Control store", message, retryable: true });
  return {
    health: "unavailable",
    message,
    seed: null,
    picture: Effect.fail(failure),
    setDaemonLimit: () => Effect.fail(failure),
    establishConnection: () => Effect.fail(failure),
    revokeConnection: () => Effect.fail(failure),
    removeConnection: () => Effect.fail(failure),
    setHarnessEnabled: () => Effect.fail(failure),
    updateOperationSettings: () => Effect.fail(failure),
    installPlugin: () => Effect.fail(failure),
    uninstallPlugin: () => Effect.fail(failure),
    updateContributionSetting: () => Effect.fail(failure),
    withWrite: (effect) => effect,
  };
};

export const ControlStore = Context.Reference<ControlStoreService>(
  "@cogwork/engine/control-store/ControlStore",
  { defaultValue: () => unavailable("Control store did not boot") },
);

const recoverBootFailure = (cause: Cause.Cause<unknown>) =>
  Cause.hasInterruptsOnly(cause)
    ? Effect.interrupt
    : Effect.logError("control store boot failed", { cause: Cause.pretty(cause) }).pipe(
        Effect.as(unavailable(bootFailureMessage(cause))),
      );

const bootControlStore = (storePath: string, preflightError: ControlStoreBootError | null) => {
  if (preflightError) return Effect.succeed(unavailable(preflightError.message));
  return Effect.andThen(boot(storePath), makeAvailableControlStore).pipe(
    Effect.catchCause(recoverBootFailure),
  );
};

export const bootControlStoreLayer = (storePath: string, options: ControlStoreBootOptions) =>
  Layer.unwrap(
    Effect.map(prepareSchemaFallback(storePath, options), (preflightError) =>
      Layer.effect(ControlStore, bootControlStore(storePath, preflightError)).pipe(
        Layer.provideMerge(controlStoreClientLayer(storePath, options)),
      ),
    ),
  );
