import {
  Connection as ConnectionSchema,
  type ContributionSettingCell,
  ContributionSettingRow as ContributionSettingRowSchema,
  ContributionSettingScope,
  type ContributionSettingValue,
  ControlStoreFailure,
  type DaemonLimits,
  DefaultSettingLevel,
  DaemonLimits as DaemonLimitsSchema,
  HarnessEnablement,
  type HarnessName,
  type OperationSettingCell,
  OperationSettingName,
  type OperationSettingRow,
  OperationSettingRow as OperationSettingRowSchema,
  OperationSettingScope,
  type PluginInstall,
  PluginInstall as PluginInstallSchema,
  PrivateWorkspaceOverlayScope,
  RuntimeHostScope,
  SettingsProfileScope,
  StaleControlStoreWrite,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

export const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

export const storeFailure = (operation: string) => (cause: unknown) =>
  ControlStoreFailure.make({ operation, message: messageOf(cause), retryable: true });

const decodeDaemonLimits = Schema.decodeUnknownEffect(DaemonLimitsSchema);
const decodeConnection = Schema.decodeUnknownEffect(ConnectionSchema);
const decodeContributionSettingRow = Schema.decodeUnknownEffect(ContributionSettingRowSchema);
const decodeOperationSettingRow = Schema.decodeUnknownEffect(OperationSettingRowSchema);
const decodePluginInstall = Schema.decodeUnknownEffect(PluginInstallSchema);
const JsonValue = Schema.fromJsonString(Schema.Unknown);
const decodeJson = Schema.decodeUnknownEffect(JsonValue);
const encodeJson = Schema.encodeUnknownEffect(JsonValue);
const isStaleControlStoreWrite = Schema.is(StaleControlStoreWrite);

export const setDaemonLimitFailure = (cause: unknown) =>
  isStaleControlStoreWrite(cause) ? cause : storeFailure("set daemon limit")(cause);

const StoredOperationSettingRow = Schema.Struct({
  setting: Schema.String,
  scope: Schema.Literals(["settings-profile", "runtime-host", "private-workspace-overlay"]),
  workspace: Schema.String,
  value: Schema.String,
});
type StoredOperationSettingRow = typeof StoredOperationSettingRow.Type;

const StoredContributionSettingRow = Schema.Struct({
  contribution: Schema.String,
  scope: Schema.Literals(["settings-profile", "private-workspace-overlay"]),
  workspace: Schema.String,
  enabled: Schema.Literals([0, 1]),
});
type StoredContributionSettingRow = typeof StoredContributionSettingRow.Type;

const StoredSettingsProfileScope = Schema.Struct({ scope: Schema.Literal("settings-profile") });
const StoredRuntimeHostScope = Schema.Struct({ scope: Schema.Literal("runtime-host") });
const StoredPrivateWorkspaceOverlayScope = Schema.Struct({
  scope: Schema.Literal("private-workspace-overlay"),
  workspace: WorkspaceId,
});

const StoredOperationSettingScope = Schema.Union([
  StoredSettingsProfileScope,
  StoredRuntimeHostScope,
  StoredPrivateWorkspaceOverlayScope,
]).pipe(Schema.toTaggedUnion("scope"));
const decodeStoredOperationSettingScope = Schema.decodeUnknownEffect(StoredOperationSettingScope);

const StoredContributionSettingScope = Schema.Union([
  StoredSettingsProfileScope,
  StoredPrivateWorkspaceOverlayScope,
]).pipe(Schema.toTaggedUnion("scope"));
const decodeStoredContributionSettingScope = Schema.decodeUnknownEffect(StoredContributionSettingScope);

const decodeStoredContributionSettingRows = Schema.decodeUnknownEffect(
  Schema.Array(StoredContributionSettingRow),
);

const decodeStoredOperationSettingRows = Schema.decodeUnknownEffect(Schema.Array(StoredOperationSettingRow));

const StoredHarnessSetting = Schema.Struct({
  harness: Schema.String,
  enabled: Schema.Literals([0, 1]),
});
type StoredHarnessSetting = typeof StoredHarnessSetting.Type;
const decodeStoredHarnessSettings = Schema.decodeUnknownEffect(Schema.Array(StoredHarnessSetting));
const decodeHarnessSettings = Schema.decodeUnknownEffect(Schema.Array(HarnessEnablement));

const readHarnessSettings = Effect.fn("ControlStore.readHarnessSettings")(function* (
  sql: SqlClient.SqlClient,
) {
  const stored = yield* sql<StoredHarnessSetting>`
    SELECT harness, enabled
    FROM harness_settings
    ORDER BY harness
  `;
  const rows = yield* decodeStoredHarnessSettings(stored);
  return yield* decodeHarnessSettings(
    rows.map((row) => ({ harness: row.harness, enabled: row.enabled === 1 })),
  );
});

const StoredPluginInstall = Schema.Struct({
  pluginId: Schema.String,
  resolvedIdentity: Schema.String,
  principal: Schema.String,
  installedAtMillis: Schema.Finite,
});
type StoredPluginInstall = typeof StoredPluginInstall.Type;
const decodeStoredPluginInstalls = Schema.decodeUnknownEffect(Schema.Array(StoredPluginInstall));

const contributionScopeOf = StoredContributionSettingScope.match({
  "settings-profile": () => SettingsProfileScope.make({}),
  "private-workspace-overlay": ({ workspace }) => PrivateWorkspaceOverlayScope.make({ workspace }),
});

const decodeStoredContributionSettingRow = Effect.fn("ControlStore.decodeStoredContributionSettingRow")(
  function* (row: StoredContributionSettingRow) {
    const scope = yield* decodeStoredContributionSettingScope(row);
    return yield* decodeContributionSettingRow({
      contribution: { id: row.contribution, kind: "mcp-server" },
      scope: contributionScopeOf(scope),
      enabled: row.enabled === 1,
    });
  },
);

const readContributionSettings = (sql: SqlClient.SqlClient) =>
  Effect.gen(function* () {
    const stored = yield* sql<StoredContributionSettingRow>`
      SELECT contribution, scope, workspace, enabled
      FROM contribution_settings
      ORDER BY contribution, scope, workspace
    `;
    const rows = yield* decodeStoredContributionSettingRows(stored);
    return yield* Effect.forEach(rows, decodeStoredContributionSettingRow, { concurrency: 1 });
  });

const StoredConnection = Schema.Struct({
  id: Schema.String,
  system: Schema.String,
  account: Schema.String,
  status: Schema.String,
});
type StoredConnection = typeof StoredConnection.Type;
const decodeStoredConnections = Schema.decodeUnknownEffect(Schema.Array(StoredConnection));

const readConnections = Effect.fn("ControlStore.readConnections")(function* (sql: SqlClient.SqlClient) {
  const stored = yield* sql<StoredConnection>`
      SELECT id, system, account, status
      FROM connections
      ORDER BY system, account
    `;
  const rows = yield* decodeStoredConnections(stored);
  return yield* Effect.forEach(rows, (row) => decodeConnection(row), { concurrency: 1 });
});

const operationScopeOf = StoredOperationSettingScope.match({
  "settings-profile": () => SettingsProfileScope.make({}),
  "runtime-host": () => RuntimeHostScope.make({}),
  "private-workspace-overlay": ({ workspace }) => PrivateWorkspaceOverlayScope.make({ workspace }),
});

const decodeStoredOperationSettingRow = Effect.fn("ControlStore.decodeStoredOperationSettingRow")(function* (
  row: StoredOperationSettingRow,
) {
  if (!Schema.is(OperationSettingName)(row.setting)) {
    yield* Effect.logWarning("ignored stored retired or unknown Operation setting", {
      setting: row.setting,
    });
    return Option.none();
  }
  const value = yield* decodeJson(row.value);
  const scope = yield* decodeStoredOperationSettingScope(row);
  const decoded = yield* decodeOperationSettingRow({
    setting: row.setting,
    level: DefaultSettingLevel.make({}),
    scope: operationScopeOf(scope),
    value,
  });
  return Option.some(decoded);
});

const readOperationSettings = (sql: SqlClient.SqlClient) =>
  Effect.gen(function* () {
    const stored = yield* sql<StoredOperationSettingRow>`
      SELECT setting, scope, workspace, value
      FROM operation_settings
      ORDER BY setting, scope, workspace
    `;
    const rows = yield* decodeStoredOperationSettingRows(stored);
    return yield* Effect.forEach(rows, decodeStoredOperationSettingRow, { concurrency: 1 }).pipe(
      Effect.map(Arr.getSomes),
    );
  });

export const readPluginInstalls = (sql: SqlClient.SqlClient) =>
  Effect.gen(function* () {
    const stored = yield* sql<StoredPluginInstall>`
      SELECT
        plugin_id AS pluginId,
        resolved_identity AS resolvedIdentity,
        principal,
        installed_at_millis AS installedAtMillis
      FROM plugin_installs
      ORDER BY plugin_id
    `;
    const rows = yield* decodeStoredPluginInstalls(stored);
    return yield* Effect.forEach(rows, (row) => decodePluginInstall(row), { concurrency: 1 });
  });

export const readPicture = (sql: SqlClient.SqlClient) =>
  Effect.gen(function* () {
    const [row] = yield* sql<DaemonLimits>`
      SELECT
        global_concurrency AS globalConcurrency,
        per_workspace_concurrency AS perWorkspaceConcurrency,
        daily_budget AS dailyBudget,
        revision
      FROM daemon_limits
      WHERE id = 1
    `;
    const daemonLimits = yield* decodeDaemonLimits(row);
    const [connections, harnessSettings, operationSettings, pluginInstalls, contributionSettings] =
      yield* Effect.all(
        [
          readConnections(sql),
          readHarnessSettings(sql),
          readOperationSettings(sql),
          readPluginInstalls(sql),
          readContributionSettings(sql),
        ],
        { concurrency: 1 },
      );
    return {
      daemonLimits,
      connections,
      harnessSettings,
      operationSettings,
      pluginInstalls,
      contributionSettings,
    };
  });

export const writeHarnessEnabled = Effect.fn("ControlStore.writeHarnessEnabled")(function* (
  sql: SqlClient.SqlClient,
  harness: HarnessName,
  enabled: boolean,
) {
  if (enabled) {
    yield* sql`DELETE FROM harness_settings WHERE harness = ${harness}`;
    return;
  }
  yield* sql`
    INSERT INTO harness_settings (harness, enabled)
    VALUES (${harness}, 0)
    ON CONFLICT (harness)
    DO UPDATE SET enabled = excluded.enabled
  `;
});

const storedContributionCell = (cell: ContributionSettingCell) =>
  ContributionSettingScope.match(cell.scope, {
    SettingsProfile: () => ({
      contribution: cell.contribution.id,
      scope: "settings-profile",
      workspace: "",
    }),
    PrivateWorkspaceOverlay: ({ workspace }) => ({
      contribution: cell.contribution.id,
      scope: "private-workspace-overlay",
      workspace,
    }),
  });

export const setContributionSetting = Effect.fn("ControlStore.setContributionSetting")(function* (
  sql: SqlClient.SqlClient,
  row: ContributionSettingValue,
) {
  const cell = storedContributionCell(row);
  yield* sql`
    INSERT INTO contribution_settings (contribution, scope, workspace, enabled)
    VALUES (${cell.contribution}, ${cell.scope}, ${cell.workspace}, ${row.enabled ? 1 : 0})
    ON CONFLICT (contribution, scope, workspace)
    DO UPDATE SET enabled = excluded.enabled
  `;
});

export const clearContributionSetting = Effect.fn("ControlStore.clearContributionSetting")(function* (
  sql: SqlClient.SqlClient,
  cell: ContributionSettingCell,
) {
  const stored = storedContributionCell(cell);
  yield* sql`
    DELETE FROM contribution_settings
    WHERE contribution = ${stored.contribution}
      AND scope = ${stored.scope}
      AND workspace = ${stored.workspace}
  `;
});

const storedCell = (cell: OperationSettingCell) =>
  OperationSettingScope.match(cell.scope, {
    SettingsProfile: () => ({ setting: cell.setting, scope: "settings-profile", workspace: "" }),
    RuntimeHost: () => ({ setting: cell.setting, scope: "runtime-host", workspace: "" }),
    PrivateWorkspaceOverlay: ({ workspace }) => ({
      setting: cell.setting,
      scope: "private-workspace-overlay",
      workspace,
    }),
  });

export const setOperationSetting = Effect.fn("ControlStore.setOperationSetting")(function* (
  sql: SqlClient.SqlClient,
  row: OperationSettingRow,
) {
  const cell = storedCell(row);
  const value = yield* encodeJson(row.value);
  yield* sql`
    INSERT INTO operation_settings (setting, scope, workspace, value)
    VALUES (${cell.setting}, ${cell.scope}, ${cell.workspace}, ${value})
    ON CONFLICT (setting, scope, workspace)
    DO UPDATE SET value = excluded.value
  `;
});

export const clearOperationSetting = Effect.fn("ControlStore.clearOperationSetting")(function* (
  sql: SqlClient.SqlClient,
  cell: OperationSettingCell,
) {
  const stored = storedCell(cell);
  yield* sql`
    DELETE FROM operation_settings
    WHERE setting = ${stored.setting}
      AND scope = ${stored.scope}
      AND workspace = ${stored.workspace}
  `;
});

export const deleteDroppedContributionSettings = Effect.fn("ControlStore.deleteDroppedContributionSettings")(
  function* (sql: SqlClient.SqlClient, pluginId: string, contributionIds: ReadonlyArray<string>) {
    const current = yield* readContributionSettings(sql);
    const retained = new Set(contributionIds);
    const prefix = `plugin:${pluginId}/`;
    const dropped = current.flatMap(({ contribution: { id } }) =>
      id.startsWith(prefix) && !retained.has(id) ? [id] : [],
    );
    yield* Effect.forEach(
      dropped,
      (id) => sql`DELETE FROM contribution_settings WHERE contribution = ${id}`,
      {
        concurrency: 1,
        discard: true,
      },
    );
  },
);

export const writePluginInstall = Effect.fn("ControlStore.writePluginInstall")(function* (
  sql: SqlClient.SqlClient,
  record: PluginInstall,
) {
  yield* sql`
    INSERT INTO plugin_installs (plugin_id, resolved_identity, principal, installed_at_millis)
    VALUES (${record.pluginId}, ${record.resolvedIdentity}, ${record.principal}, ${record.installedAtMillis})
    ON CONFLICT (plugin_id) DO UPDATE SET
      resolved_identity = excluded.resolved_identity,
      principal = excluded.principal,
      installed_at_millis = excluded.installed_at_millis
  `;
});
