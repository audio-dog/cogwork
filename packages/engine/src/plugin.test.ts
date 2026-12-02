import {
  ContentRevision,
  ContributionSettingUpdate,
  DeclaredVersion,
  localOwnerId,
  PluginOverview,
  PrivateWorkspaceOverlayScope,
  SettingsProfileScope,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { ControlStore } from "./control-store";
import { PluginManager } from "./plugin";
import {
  catalogDocument,
  fixtureLayer,
  interruptedFixtureLayer,
  linearConnection,
  manifestDocument,
  overviewFromNewManager,
  PluginFixture,
  RemovalStarted,
  shippedCatalogLayer,
  unavailableConnectionStoreLayer,
  workspaceId,
  write,
} from "./plugin-fixtures";

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

layer(NodeServices.layer)((it) => {
  it.effect("installs atomically, enables its MCP server, and retries idempotently", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fs = yield* FileSystem.FileSystem;
      const fixture = yield* PluginFixture;
      const plugins = yield* PluginManager;
      const first = yield* plugins.install("linear", localOwnerId);
      const second = yield* plugins.install("linear", localOwnerId);
      const store = yield* ControlStore;
      if (store.health === "unavailable") return assert.fail(store.message);
      const picture = yield* store.picture;

      assert.strictEqual(first.overview.plugins[0]?.record?.resolvedIdentity, "linear@1.0.0");
      assert.deepStrictEqual(
        first.overview.plugins[0]?.provenanceStamp,
        DeclaredVersion.make({ source: "plugin:linear", version: "1.0.0" }),
      );
      assert.deepStrictEqual(second.overview, first.overview);
      const load = first.overview.plugins[0]?.contributions.find(
        (contribution) => contribution.kind === "mcp-server",
      )?.load;
      if (load?._tag !== "Loaded") return assert.fail("expected loaded MCP server");
      const mcpServer = load.mcpServer;
      assert.strictEqual(mcpServer?.connectionId, linearConnection.id);
      assert.isTrue(mcpServer?.credentialAvailable);
      assert.strictEqual(picture.pluginInstalls.length, 1);
      assert.deepStrictEqual(picture.contributionSettings, [
        {
          contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
          scope: SettingsProfileScope.make({}),
          enabled: true,
        },
      ]);
      assert.isTrue(yield* fs.exists(path.join(fixture.provisionRoot, "linear@1.0.0")));
      assert.deepStrictEqual((yield* fs.readDirectory(fixture.provisionRoot)).sort(), ["linear@1.0.0"]);
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("trims provenance values and treats a blank declared version as absent", () =>
    Effect.gen(function* () {
      const { bundlePath } = yield* PluginFixture;
      const path = yield* Path.Path;
      const plugins = yield* PluginManager;
      yield* write(
        path.join(bundlePath, "plugin.json"),
        yield* manifestDocument("  1.0.0\n", "fixture-version"),
      );
      const versioned = yield* plugins.install("linear", localOwnerId);
      yield* write(
        path.join(bundlePath, "plugin.json"),
        yield* manifestDocument(null, "\tfixture-revision  "),
      );
      const revisioned = yield* plugins.install("linear", localOwnerId);
      yield* write(
        path.join(bundlePath, "plugin.json"),
        yield* manifestDocument("  \n", "  fixture-blank-version\t"),
      );
      const blankVersion = yield* plugins.install("linear", localOwnerId);

      assert.strictEqual(versioned.overview.plugins[0]?.record?.resolvedIdentity, "linear@1.0.0");
      assert.deepStrictEqual(
        versioned.overview.plugins[0]?.provenanceStamp,
        DeclaredVersion.make({ source: "plugin:linear", version: "1.0.0" }),
      );
      assert.strictEqual(revisioned.overview.plugins[0]?.record?.resolvedIdentity, "linear@fixture-revision");
      assert.deepStrictEqual(
        revisioned.overview.plugins[0]?.provenanceStamp,
        ContentRevision.make({ source: "plugin:linear", revision: "fixture-revision" }),
      );
      assert.strictEqual(
        blankVersion.overview.plugins[0]?.record?.resolvedIdentity,
        "linear@fixture-blank-version",
      );
      assert.deepStrictEqual(
        blankVersion.overview.plugins[0]?.provenanceStamp,
        ContentRevision.make({ source: "plugin:linear", revision: "fixture-blank-version" }),
      );
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("keeps a Plugin MCP server active after its setting is cleared", () =>
    Effect.gen(function* () {
      const plugins = yield* PluginManager;
      yield* plugins.install("linear", localOwnerId);
      const store = yield* ControlStore;
      if (store.health === "unavailable") return assert.fail(store.message);
      yield* store.updateContributionSetting(
        ContributionSettingUpdate.cases.Clear.make({
          cell: {
            contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
            scope: SettingsProfileScope.make({}),
          },
        }),
      );

      const contributions = yield* plugins.contributions(workspaceId);

      assert.deepStrictEqual(
        contributions.map((contribution) => contribution.kind),
        ["mcp-server", "rules"],
      );
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("adopts a catalog version when a new Plugin manager loads", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      yield* (yield* PluginManager).install("linear", localOwnerId);
      yield* write(path.join(fixture.bundlePath, "plugin.json"), yield* manifestDocument("2.0.0"));
      const overview = yield* overviewFromNewManager(fixture);

      assert.strictEqual(overview.plugins[0]?.record?.resolvedIdentity, "linear@2.0.0");
      assert.isFalse(yield* fs.exists(path.join(fixture.provisionRoot, "linear@1.0.0")));
      assert.isTrue(yield* fs.exists(path.join(fixture.provisionRoot, "linear@2.0.0")));
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("keeps valid files active when another pointed file becomes malformed", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      const plugins = yield* PluginManager;
      yield* plugins.install("linear", localOwnerId);
      yield* write(path.join(fixture.bundlePath, "plugin.json"), yield* manifestDocument("2.0.0"));
      yield* write(path.join(fixture.bundlePath, "mcp", "linear.json"), "not json");

      const result = yield* plugins.install("linear", localOwnerId);
      const item = result.overview.plugins[0];
      const store = yield* ControlStore;
      if (store.health === "unavailable") return assert.fail(store.message);
      const picture = yield* store.picture;

      assert.strictEqual(item?.contributions.find((row) => row.kind === "rules")?.load._tag, "Loaded");
      assert.strictEqual(item?.contributions.find((row) => row.kind === "mcp-server")?.load._tag, "Failed");
      assert.strictEqual(picture.contributionSettings[0]?.contribution.id, "plugin:linear/mcp/linear");
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("names a file whose MCP config contains a bare environment interpolation", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      yield* write(
        path.join(fixture.bundlePath, "mcp", "linear.json"),
        '{"endpoint":"https://mcp.linear.app/mcp","authorization":"Bearer $' + '{LINEAR_API_KEY}"}',
      );
      const overview = (yield* (yield* PluginManager).install("linear", localOwnerId)).overview;
      const failed = overview.plugins[0]?.contributions[0];

      assert.strictEqual(failed?.load._tag, "Failed");
      assert.include(failed?.file ?? "", "linear.json");
      assert.include(failed?.load._tag === "Failed" ? failed.load.reason : "", "bare environment");
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect.each([
    {
      name: "read tools only",
      tools: { read: ["list_issues"] },
      expected: { read: ["list_issues"], write: [] },
    },
    {
      name: "read and write tools",
      tools: { read: ["list_issues"], write: ["save_issue"] },
      expected: { read: ["list_issues"], write: ["save_issue"] },
    },
  ])("carries a server file's $name", ({ tools, expected }) =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      yield* write(
        path.join(fixture.bundlePath, "mcp", "linear.json"),
        yield* encodeJson({ endpoint: "https://mcp.linear.app/mcp", tools }),
      );
      const overview = (yield* (yield* PluginManager).install("linear", localOwnerId)).overview;
      const load = overview.plugins[0]?.contributions[0]?.load;

      assert.deepStrictEqual(load?._tag === "Loaded" ? load.mcpServer?.tools : load, expected);
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect.each([
    { name: "no tool list", file: { endpoint: "https://mcp.linear.app/mcp" }, reason: "tools" },
    {
      name: "a bare list of tools",
      file: { endpoint: "https://mcp.linear.app/mcp", tools: ["list_issues"] },
      reason: "tools",
    },
    {
      name: "an unknown tool list key",
      file: { endpoint: "https://mcp.linear.app/mcp", tools: { read: [], admin: ["delete_issue"] } },
      reason: "admin",
    },
  ])("rejects a server file with $name at Plugin load", ({ file, reason }) =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      yield* write(path.join(fixture.bundlePath, "mcp", "linear.json"), yield* encodeJson(file));
      const overview = (yield* (yield* PluginManager).install("linear", localOwnerId)).overview;
      const load = overview.plugins[0]?.contributions[0]?.load;

      assert.strictEqual(load?._tag, "Failed");
      assert.include(load?._tag === "Failed" ? load.reason : "", reason);
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("loads every MCP server file the shipped Plugins contain", () =>
    Effect.gen(function* () {
      const plugins = yield* PluginManager;
      const catalog = yield* plugins.overview;
      yield* Effect.forEach(catalog.plugins, ({ pluginId }) => plugins.install(pluginId, localOwnerId), {
        discard: true,
        concurrency: 1,
      });
      const contributions = (yield* plugins.overview).plugins.flatMap((plugin) => plugin.contributions);

      assert.deepStrictEqual(
        contributions
          .filter(({ load }) => Predicate.isTagged(load, "Failed"))
          .map(({ id, load }) => ({ id, load })),
        [],
      );
      assert.isNotEmpty(contributions.filter(({ kind }) => kind === "mcp-server"));
    }).pipe(Effect.provide(shippedCatalogLayer())),
  );

  it.effect("installs nothing when the manifest is unreadable", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      yield* write(path.join(fixture.bundlePath, "plugin.json"), "not json");
      const plugins = yield* PluginManager;
      const failure = yield* Effect.flip(plugins.install("linear", localOwnerId));
      const store = yield* ControlStore;
      if (store.health === "unavailable") return assert.fail(store.message);

      assert.include(failure.file ?? "", "plugin.json");
      assert.deepStrictEqual((yield* store.picture).pluginInstalls, []);
      assert.isFalse(
        yield* (yield* FileSystem.FileSystem).exists(path.join(fixture.provisionRoot, "linear@1.0.0")),
      );
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("rejects a Plugin identity that escapes the provision root", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      yield* write(
        fixture.catalogPath,
        (yield* catalogDocument()).replace('"pluginId":"linear"', '"pluginId":"../../escape"'),
      );
      yield* write(
        path.join(fixture.bundlePath, "plugin.json"),
        (yield* manifestDocument("1.0.0")).replace('"pluginId":"linear"', '"pluginId":"../../escape"'),
      );
      const error = yield* Effect.flip((yield* PluginManager).install("../../escape", localOwnerId));

      assert.include(error.message, "identity escapes provision root");
      assert.isFalse(yield* fs.exists(path.join(fixture.root, "escape@1.0.0")));
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("uninstalls owned settings and leaves required Connections to their owner", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      const plugins = yield* PluginManager;
      yield* plugins.install("linear", localOwnerId);
      const store = yield* ControlStore;
      if (store.health === "unavailable") return assert.fail(store.message);
      yield* store.updateContributionSetting(
        ContributionSettingUpdate.cases.Set.make({
          row: {
            contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
            scope: PrivateWorkspaceOverlayScope.make({ workspace: workspaceId }),
            enabled: false,
          },
        }),
      );
      const contributions = yield* plugins.contributions(workspaceId);

      const result = yield* plugins.uninstall("linear");
      const picture = yield* store.picture;

      assert.deepStrictEqual(
        contributions.map((contribution) => contribution.kind),
        ["mcp-server", "rules"],
      );
      assert.deepStrictEqual(picture.pluginInstalls, []);
      assert.deepStrictEqual(picture.contributionSettings, []);
      assert.deepStrictEqual(result.notices, ["The linear Connection remains established."]);
      assert.isFalse(
        yield* (yield* FileSystem.FileSystem).exists(path.join(fixture.provisionRoot, "linear@1.0.0")),
      );
      const reclaimed = yield* (yield* FileSystem.FileSystem).readDirectory(
        path.join(fixture.provisionRoot, ".reclaim"),
      );
      assert.isTrue(reclaimed[0]?.startsWith("linear@1.0.0--"));
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("does not require a Connection for an uninstalled Plugin", () =>
    Effect.gen(function* () {
      const contributions = yield* (yield* PluginManager).contributions(workspaceId);

      assert.deepStrictEqual(contributions, []);
    }).pipe(Effect.provide(fixtureLayer(unavailableConnectionStoreLayer))),
  );

  it.effect("keeps disconnected Plugin contributions available for Run Plan admission", () =>
    Effect.gen(function* () {
      const plugins = yield* PluginManager;
      yield* plugins.install("linear", localOwnerId);
      const store = yield* ControlStore;
      if (store.health === "unavailable") return yield* Effect.die(new Error(store.message));
      yield* store.updateContributionSetting(
        ContributionSettingUpdate.cases.Set.make({
          row: {
            contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
            scope: SettingsProfileScope.make({}),
            enabled: false,
          },
        }),
      );
      const contributions = yield* plugins.contributions(workspaceId);

      assert.deepStrictEqual(
        contributions.map((contribution) => contribution.kind),
        ["mcp-server", "rules"],
      );
    }).pipe(Effect.provide(fixtureLayer(unavailableConnectionStoreLayer))),
  );

  it.effect("encodes the overview of a Plugin whose MCP server has no Connection", () =>
    Effect.gen(function* () {
      const { overview } = yield* (yield* PluginManager).install("linear", localOwnerId);

      const encoded = yield* Effect.result(Schema.encodeEffect(PluginOverview)(overview));

      assert.isTrue(Result.isSuccess(encoded), String(encoded));
    }).pipe(Effect.provide(fixtureLayer(unavailableConnectionStoreLayer))),
  );

  it.effect("keeps membership retryable when file reclamation fails", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      const plugins = yield* PluginManager;
      yield* plugins.install("linear", localOwnerId);
      yield* fs.writeFileString(path.join(fixture.provisionRoot, ".reclaim"), "blocked");

      yield* Effect.flip(plugins.uninstall("linear"));
      const store = yield* ControlStore;
      if (store.health === "unavailable") return assert.fail(store.message);
      assert.strictEqual((yield* store.picture).pluginInstalls.length, 1);
      assert.isTrue(yield* fs.exists(path.join(fixture.provisionRoot, "linear@1.0.0")));

      yield* fs.remove(path.join(fixture.provisionRoot, ".reclaim"));
      yield* plugins.uninstall("linear");
      assert.deepStrictEqual((yield* store.picture).pluginInstalls, []);
    }).pipe(Effect.provide(fixtureLayer())),
  );

  it.effect("restores provisioned files when uninstall is interrupted before membership removal", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const fixture = yield* PluginFixture;
      const removalStarted = yield* RemovalStarted;
      const plugins = yield* PluginManager;
      yield* plugins.install("linear", localOwnerId);
      const uninstalling = yield* plugins
        .uninstall("linear")
        .pipe(Effect.forkChild({ startImmediately: true }));
      yield* Deferred.await(removalStarted);
      yield* Fiber.interrupt(uninstalling);

      const store = yield* ControlStore;
      if (store.health === "unavailable") return assert.fail(store.message);
      assert.strictEqual((yield* store.picture).pluginInstalls.length, 1);
      assert.isTrue(yield* fs.exists(path.join(fixture.provisionRoot, "linear@1.0.0")));
    }).pipe(Effect.provide(interruptedFixtureLayer())),
  );
});
