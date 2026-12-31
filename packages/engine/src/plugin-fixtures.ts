import { Connection, ConnectionId, ConnectionReadiness, WorkspaceId } from "@cogwork/contracts";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Latch from "effect/Latch";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { ConnectionStore } from "./connections/connection";
import { bootControlStoreLayer, ControlStore } from "./control-store";
import { PluginManager, pluginManagerLayer } from "./plugin";

export const write = Effect.fn("test.writePluginFile")(function* (file: string, content: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.makeDirectory(path.dirname(file), { recursive: true });
  yield* fs.writeFileString(file, content);
});

const interruptionGate = Latch.makeUnsafe();

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

export const catalogDocument = () =>
  encodeJson({
    plugins: [
      {
        pluginId: "linear",
        name: "Linear",
        summary: "Linear tools",
        bundle: "bundles/linear",
      },
    ],
  });

export const workspaceId = WorkspaceId.make("workspace-1");
export const linearConnection = Connection.make({
  id: ConnectionId.make("linear/acme"),
  system: "linear",
  account: "acme",
  status: "established",
});
const connectionStoreLayer = Layer.succeed(ConnectionStore, {
  overview: Effect.succeed({ connections: [] }),
  find: (connectionId) => Effect.succeed(connectionId === linearConnection.id ? linearConnection : null),
  findSystem: (system) => Effect.succeed(system === "linear" ? linearConnection : null),
  bearer: () => Effect.die("unexpected credential read"),
  readiness: () => Effect.succeed(ConnectionReadiness.cases.Ready.make({})),
  requireReady: () => Effect.void,
  requireSystemReady: () => Effect.void,
  establish: () => Exit.succeed(linearConnection),
  revoke: () => Effect.void,
  remove: () => Effect.void,
});
export const unavailableConnectionStoreLayer = Layer.succeed(ConnectionStore, {
  overview: Effect.succeed({ connections: [] }),
  find: () => Effect.succeed(null),
  findSystem: () => Effect.succeed(null),
  bearer: () => Effect.die("unexpected credential read"),
  readiness: () => Effect.succeed(ConnectionReadiness.cases.NotReady.make({ reason: "Not connected" })),
  requireReady: () => Effect.die("unexpected Connection requirement"),
  requireSystemReady: () => Effect.die("unexpected Connection requirement"),
  establish: () => Effect.die("unexpected Connection establishment"),
  revoke: () => Effect.void,
  remove: () => Effect.void,
});
const configLayer = ConfigProvider.layer(ConfigProvider.fromEnv({ env: { LINEAR_API_KEY: "test-key" } }));

export const manifestDocument = (version: string | null, provenance = `fixture-${version}`) => {
  const manifest = {
    pluginId: "linear",
    provenance,
    authRecipe: null,
    requiredConnections: ["linear"],
    contributions: [
      {
        kind: "mcp-server",
        localName: "linear",
        summary: "Linear MCP server",
        file: "mcp/linear.json",
      },
      {
        kind: "rules",
        localName: "linear-style",
        summary: "Linear conventions",
        file: "rules/linear-style.md",
      },
    ],
  };
  return encodeJson(version === null ? manifest : { ...manifest, version });
};

interface PluginFixtureState {
  readonly root: string;
  readonly catalogPath: string;
  readonly bundlePath: string;
  readonly storePath: string;
  readonly provisionRoot: string;
}

const storeLayerAt = (storePath: string) =>
  Layer.effect(ControlStore, ControlStore).pipe(
    Layer.provide(bootControlStoreLayer(storePath, { backupDirectory: `${storePath}.backups` })),
  );

export class PluginFixture extends Context.Service<PluginFixture, PluginFixtureState>()(
  "@cogwork/engine/plugin-fixtures/PluginFixture",
) {
  static readonly layer = Layer.effect(
    PluginFixture,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-plugin-" });
      const catalogPath = path.join(root, "catalog.json");
      const bundlePath = path.join(root, "bundles", "linear");
      const storePath = path.join(root, "control.db");
      const provisionRoot = path.join(root, "provisioned");
      yield* write(catalogPath, yield* catalogDocument());
      yield* write(path.join(bundlePath, "plugin.json"), yield* manifestDocument("1.0.0"));
      yield* write(
        path.join(bundlePath, "mcp", "linear.json"),
        '{"endpoint":"https://mcp.linear.app/mcp","secret":{"env":"LINEAR_API_KEY"},"tools":{"read":["list_issues"]}}',
      );
      yield* write(path.join(bundlePath, "rules", "linear-style.md"), "Prefer short issue titles.");
      return { root, catalogPath, bundlePath, storePath, provisionRoot };
    }),
  );
}

export class RemovalStarted extends Context.Service<RemovalStarted, Deferred.Deferred<void>>()(
  "@cogwork/engine/plugin-fixtures/RemovalStarted",
) {
  static readonly layer = Layer.effect(RemovalStarted, Deferred.make<void>());
}

const managerLayerFor = <E, R>(
  fixture: PluginFixtureState,
  connections: typeof connectionStoreLayer,
  storeLayer: Layer.Layer<Layer.Success<ReturnType<typeof storeLayerAt>>, E, R>,
) =>
  Layer.merge(
    pluginManagerLayer({
      catalogPath: fixture.catalogPath,
      provisionRoot: fixture.provisionRoot,
    }).pipe(Layer.provide(connections), Layer.provideMerge(storeLayer)),
    configLayer,
  );

export const fixtureLayer = (connections: typeof connectionStoreLayer = connectionStoreLayer) =>
  Layer.unwrap(
    Effect.map(PluginFixture, (fixture) =>
      managerLayerFor(fixture, connections, storeLayerAt(fixture.storePath)),
    ),
  ).pipe(Layer.provideMerge(PluginFixture.layer));

export const shippedCatalogLayer = (connections: typeof connectionStoreLayer = connectionStoreLayer) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-shipped-plugins-" });
      const storePath = path.join(root, "control.db");
      const fixture = {
        root,
        catalogPath: yield* path.fromFileUrl(new URL("../plugins/catalog.json", import.meta.url)),
        bundlePath: root,
        storePath,
        provisionRoot: path.join(root, "provisioned"),
      };
      return managerLayerFor(fixture, connections, storeLayerAt(storePath));
    }),
  );

export const overviewFromNewManager = (fixture: PluginFixtureState) =>
  Effect.flatMap(PluginManager, (plugins) => plugins.overview).pipe(
    Effect.provide(managerLayerFor(fixture, connectionStoreLayer, storeLayerAt(fixture.storePath))),
  );

const interruptedStoreLayer = Layer.unwrap(
  Effect.gen(function* () {
    const fixture = yield* PluginFixture;
    const removalStarted = yield* RemovalStarted;
    return Layer.effect(
      ControlStore,
      Effect.map(ControlStore, (store) =>
        store.health === "unavailable"
          ? store
          : {
              ...store,
              uninstallPlugin: () =>
                Deferred.succeed(removalStarted, undefined).pipe(
                  Effect.andThen(interruptionGate.await),
                  Effect.flatMap(() => Effect.die("interruption gate opened")),
                ),
            },
      ),
    ).pipe(Layer.provide(storeLayerAt(fixture.storePath)));
  }),
);

export const interruptedFixtureLayer = () =>
  Layer.unwrap(
    Effect.map(PluginFixture, (fixture) =>
      managerLayerFor(fixture, connectionStoreLayer, interruptedStoreLayer),
    ),
  ).pipe(Layer.provideMerge(Layer.merge(PluginFixture.layer, RemovalStarted.layer)));
