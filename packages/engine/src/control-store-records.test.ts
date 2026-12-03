import {
  Connection,
  ConnectionId,
  type ContributionSettingCell,
  ContributionSettingUpdate,
  DefaultSettingLevel,
  HarnessEnablement,
  HarnessName,
  OperationSettingUpdate,
  PrivateWorkspaceOverlayScope,
  resolveOperationSetting,
  SettingsProfileScope,
  WorkspaceId,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Predicate from "effect/Predicate";

import { readControlStore } from "./control-store";
import {
  ControlStoreLogProbe,
  poke,
  query,
  storeAt,
  temporaryStore,
  withStore,
} from "./control-store-fixtures";

const reloadedSeed = (storePath: string) =>
  withStore(storePath, Effect.succeed).pipe(Effect.map((store) => store.seed));

const persistConnectionState = Effect.fn("test.persistConnectionState")((storePath: string) =>
  withStore(storePath, (store) =>
    Effect.gen(function* () {
      yield* store.establishConnection(
        Connection.make({
          id: ConnectionId.make("linear/acme"),
          system: "linear",
          account: "acme",
          status: "established",
        }),
      );
      yield* store.revokeConnection(ConnectionId.make("linear/acme"));
      yield* store.establishConnection(
        Connection.make({
          id: ConnectionId.make("granola/person@example.com"),
          system: "granola",
          account: "person@example.com",
          status: "established",
        }),
      );
      yield* store.establishConnection(
        Connection.make({
          id: ConnectionId.make("slack/T-STUB"),
          system: "slack",
          account: "T-STUB",
          status: "established",
        }),
      );
    }),
  ),
);

const establishSecondAccount = Effect.fn("test.establishSecondAccount")((storePath: string) =>
  withStore(storePath, (store) =>
    Effect.gen(function* () {
      yield* store.establishConnection(
        Connection.make({
          id: ConnectionId.make("linear/acme"),
          system: "linear",
          account: "acme",
          status: "established",
        }),
      );
      yield* store.establishConnection(
        Connection.make({
          id: ConnectionId.make("linear/other"),
          system: "linear",
          account: "other",
          status: "established",
        }),
      );
    }),
  ),
);

const workspace = WorkspaceId.make("example");

layer(NodeServices.layer)((it) => {
  it.effect("persists Connection lifecycle state", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* persistConnectionState(storePath);

      const reloaded = yield* readControlStore(storePath);
      assert.strictEqual(reloaded.connections.length, 3);
      assert.deepStrictEqual(
        reloaded.connections
          .map(({ id, status }) => ({ id, status }))
          .sort((left, right) => left.id.localeCompare(right.id)),
        [
          { id: "granola/person@example.com", status: "established" },
          { id: "linear/acme", status: "revoked" },
          { id: "slack/T-STUB", status: "established" },
        ],
      );
    }),
  );

  it.effect("stores Connections by system and account", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* establishSecondAccount(storePath);

      const reloaded = yield* readControlStore(storePath);
      assert.deepStrictEqual(reloaded.connections.map((connection) => connection.id).sort(), [
        "linear/acme",
        "linear/other",
      ]);
    }),
  );

  it.effect("persists every limit column and reads them after restart", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* withStore(storePath, (store) =>
        Effect.all(
          [
            store.setDaemonLimit({ key: "global-concurrency", value: 8, expectedRevision: 0 }),
            store.setDaemonLimit({ key: "per-workspace-concurrency", value: 3, expectedRevision: 1 }),
            store.setDaemonLimit({ key: "daily-budget", value: 20, expectedRevision: 2 }),
          ],
          { concurrency: 1, discard: true },
        ),
      );
      const seed = yield* reloadedSeed(storePath);

      assert.deepStrictEqual(seed.daemonLimits, {
        globalConcurrency: 8,
        perWorkspaceConcurrency: 3,
        dailyBudget: 20,
        revision: 3,
      });
    }),
  );

  it.effect("sets, clears, and reloads raw Operation setting rows", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* withStore(storePath, (store) =>
        store.updateOperationSettings([
          OperationSettingUpdate.cases.Set.make({
            row: {
              setting: "model",
              level: DefaultSettingLevel.make({}),
              scope: PrivateWorkspaceOverlayScope.make({ workspace }),
              value: "overlay-default",
            },
          }),
          OperationSettingUpdate.cases.Set.make({
            row: {
              setting: "model",
              level: DefaultSettingLevel.make({}),
              scope: SettingsProfileScope.make({}),
              value: "profile-operation",
            },
          }),
          OperationSettingUpdate.cases.Set.make({
            row: {
              setting: "model-options",
              level: DefaultSettingLevel.make({}),
              scope: SettingsProfileScope.make({}),
              value: { effort: "high", speed: true },
            },
          }),
        ]),
      );

      const reloaded = yield* reloadedSeed(storePath);

      assert.strictEqual(
        resolveOperationSetting(reloaded.operationSettings, "model", { workspace }),
        "overlay-default",
      );
      assert.deepStrictEqual(
        resolveOperationSetting(reloaded.operationSettings, "model-options", { workspace }),
        { effort: "high", speed: true },
      );

      const cleared = yield* withStore(storePath, (store) =>
        store.updateOperationSettings([
          OperationSettingUpdate.cases.Clear.make({
            cell: {
              setting: "model",
              level: DefaultSettingLevel.make({}),
              scope: SettingsProfileScope.make({}),
            },
          }),
        ]),
      );

      assert.strictEqual(
        resolveOperationSetting(cleared.operationSettings, "model", { workspace }),
        "overlay-default",
      );
    }),
  );

  it.layer(ControlStoreLogProbe.layer)((it) => {
    it.effect("ignores a stored retired effort setting without dropping valid settings", () =>
      Effect.gen(function* () {
        const { storePath } = yield* temporaryStore();
        const logProbe = yield* ControlStoreLogProbe;
        assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
        yield* poke(
          storePath,
          `INSERT INTO operation_settings (setting, scope, workspace, value)
           VALUES
             ('model', 'settings-profile', '', '"openai/gpt-5"'),
             ('effort', 'settings-profile', '', '"high"');`,
        );

        const reloaded = yield* readControlStore(storePath).pipe(Effect.withLogger(logProbe.logger));

        assert.strictEqual(reloaded.operationSettings.length, 1);
        assert.strictEqual(reloaded.operationSettings[0]?.setting, "model");
        const entries = yield* logProbe.entries;
        const isRetiredSettingWarning = (entry: (typeof entries)[number]) => {
          const matches =
            entry.level === "WARN" &&
            Array.isArray(entry.message) &&
            entry.message.includes("ignored stored retired or unknown Operation setting");
          return matches;
        };
        const warnings = entries.filter(isRetiredSettingWarning);
        assert.strictEqual(warnings.length, 1);
      }),
    );
  });

  it.effect("sets, clears, and reloads raw contribution setting rows", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const contribution = {
        id: "local:repo/mcp/tools",
        kind: "mcp-server",
      } satisfies ContributionSettingCell["contribution"];
      const scope = PrivateWorkspaceOverlayScope.make({ workspace });

      yield* withStore(storePath, (store) =>
        store.updateContributionSetting(
          ContributionSettingUpdate.cases.Set.make({ row: { contribution, scope, enabled: true } }),
        ),
      );

      const reloaded = yield* reloadedSeed(storePath);

      assert.deepStrictEqual(reloaded.contributionSettings, [{ contribution, scope, enabled: true }]);

      const cleared = yield* withStore(storePath, (store) =>
        store.updateContributionSetting(
          ContributionSettingUpdate.cases.Clear.make({ cell: { contribution, scope } }),
        ),
      );

      assert.deepStrictEqual(cleared.contributionSettings, []);
    }),
  );

  it.effect("sets and reloads Harness enablement", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const codex = HarnessName.make("codex");

      yield* withStore(storePath, (store) => store.setHarnessEnabled(codex, false));

      const reloaded = yield* reloadedSeed(storePath);
      assert.deepStrictEqual(reloaded.harnessSettings, [
        HarnessEnablement.make({ harness: codex, enabled: false }),
      ]);

      const enabled = yield* withStore(storePath, (store) => store.setHarnessEnabled(codex, true));
      assert.deepStrictEqual(enabled.harnessSettings, []);
    }),
  );

  it.effect("reads the whole picture without booting or writing the store", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* withStore(storePath, (store) =>
        store.setDaemonLimit({ key: "global-concurrency", value: 8, expectedRevision: 0 }),
      );

      assert.deepStrictEqual((yield* readControlStore(storePath)).daemonLimits, {
        globalConcurrency: 8,
        perWorkspaceConcurrency: 4,
        dailyBudget: 50,
        revision: 1,
      });
    }),
  );

  it.effect("does not create a missing store during a read", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { storePath } = yield* temporaryStore();

      const failure = yield* Effect.flip(readControlStore(storePath));

      assert.strictEqual(failure._tag, "ControlStoreFailure");
      assert.isFalse(yield* fs.exists(storePath));
    }),
  );

  it.effect("rejects a stale revision without changing the durable row", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const stale = yield* withStore(storePath, (store) =>
        Effect.andThen(
          store.setDaemonLimit({ key: "global-concurrency", value: 8, expectedRevision: 0 }),
          store.setDaemonLimit({ key: "daily-budget", value: 20, expectedRevision: 0 }).pipe(Effect.flip),
        ),
      );

      assert.strictEqual(stale._tag, "StaleControlStoreWrite");
      if (!Predicate.isTagged(stale, "StaleControlStoreWrite")) return assert.fail("expected stale write");
      assert.strictEqual(stale.expectedRevision, 0);
      assert.strictEqual(stale.actualRevision, 1);
      assert.deepStrictEqual(
        yield* query(
          storePath,
          "SELECT global_concurrency, per_workspace_concurrency, daily_budget, revision FROM daemon_limits",
        ),
        [{ global_concurrency: 8, per_workspace_concurrency: 4, daily_budget: 50, revision: 1 }],
      );
    }),
  );
});
