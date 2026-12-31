import { resolveDataFolder } from "@cogwork/contracts";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import { assert, it, vi } from "@effect/vitest";
import { ConfigProvider, Effect, FileSystem, Layer } from "effect";

import { type DataFolderApp, lockDataFolder, setDataFolderPaths } from "./data-folder";

const makeFakeApp = () => {
  const record = vi.fn<(call: string, path?: string) => boolean>(() => false);
  const app: DataFolderApp = {
    commandLine: { appendSwitch: () => {} },
    getPath: () => "/home/person",
    requestSingleInstanceLock: () => record("requestSingleInstanceLock"),
    setPath: record,
  };
  return { app, calls: record.mock.calls };
};

const resolveWith = (env: Record<string, string>) =>
  resolveDataFolder("/home/person").pipe(
    Effect.provide(Layer.merge(NodePath.layer, ConfigProvider.layer(ConfigProvider.fromEnv({ env })))),
  );

it.effect.each([
  {
    name: "the default Data folder",
    dataFolder: resolveWith({}),
    userData: "/home/person/.cogwork/desktop",
  },
  {
    name: "the folder of COGWORK_HOME",
    dataFolder: resolveWith({ COGWORK_HOME: "/srv/cogwork-second" }),
    userData: "/srv/cogwork-second/desktop",
  },
])("[DA-04] moves the userData of Electron into $name", ({ dataFolder, userData }) =>
  Effect.gen(function* () {
    const { app, calls } = makeFakeApp();

    setDataFolderPaths(app, yield* dataFolder);

    assert.deepInclude(calls, ["userData", userData]);
  }),
);

it("[DA-05] sets the three paths before it asks for the single-instance lock, and gives the answer of the lock", () => {
  const { app, calls } = makeFakeApp();

  const { hasSingleInstanceLock } = lockDataFolder(app);

  const callNames = calls.map(([call]) => call);
  assert.sameMembers(callNames.slice(0, -1), ["userData", "sessionData", "crashDumps"]);
  assert.strictEqual(callNames.at(-1), "requestSingleInstanceLock");
  assert.isFalse(hasSingleInstanceLock);
});

it.effect("[DA-05] sets the three paths for a Data folder that does not exist yet, and makes no folder", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const { app, calls } = makeFakeApp();
    const folder = yield* resolveWith({ COGWORK_HOME: "/tmp/cogwork-folder-that-does-not-exist" });

    setDataFolderPaths(app, folder);

    assert.sameDeepMembers(calls, [
      ["userData", "/tmp/cogwork-folder-that-does-not-exist/desktop"],
      ["sessionData", "/tmp/cogwork-folder-that-does-not-exist/cache/desktop"],
      ["crashDumps", "/tmp/cogwork-folder-that-does-not-exist/cache/crash-dumps"],
    ]);
    assert.isFalse(yield* fs.exists(folder.root));
  }).pipe(Effect.provide(NodeFileSystem.layer)),
);
