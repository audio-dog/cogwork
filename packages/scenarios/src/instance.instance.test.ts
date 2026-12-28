import * as NodeServices from "@effect/platform-node/NodeServices";
import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest";
import { Effect, FileSystem } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import { prepareInstance } from "./instance.mjs";

const systemFolders = ["/usr/bin", "/bin", "/usr/sbin", "/sbin"];

const fakeCliVersions = [
  { cli: "claude", version: "2.1.238 (Claude Code)" },
  { cli: "codex", version: "codex-cli 1.0.0" },
  { cli: "agent", version: "2026.08.11-fake" },
];

const prepare = () => Effect.promise(() => prepareInstance());

const acquireInstance = () => Effect.acquireRelease(prepare(), ({ remove }) => Effect.promise(remove));

const isInSystemFolder = (file: string) =>
  !file.split("/").includes("..") && systemFolders.some((folder) => file.startsWith(`${folder}/`));

const isLinkToSystemProgram = Effect.fn("isLinkToSystemProgram")(function* (file: string) {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.readLink(file).pipe(
    Effect.map(isInSystemFolder),
    Effect.orElseSucceed(() => false),
  );
});

const isPathOfInstance = Effect.fn("isPathOfInstance")(function* (instanceFolder: string, path: string) {
  const fs = yield* FileSystem.FileSystem;
  const [bin, ...afterBin] = path.split(":");
  if (bin !== `${instanceFolder}/bin`) return false;
  if (afterBin.join(":") === systemFolders.join(":")) return true;

  const [links = "", ...afterLinks] = afterBin;
  const isOtherFolderOfInstance =
    links.startsWith(`${instanceFolder}/`) &&
    !["bin", "home", "data"].some((name) => links === `${instanceFolder}/${name}`);
  if (!isOtherFolderOfInstance || afterLinks.length > 0) return false;

  const names = yield* fs.readDirectory(links);
  const linksToSystem = yield* Effect.filter(names, (name) => isLinkToSystemProgram(`${links}/${name}`));
  return names.length > 0 && linksToSystem.length === names.length;
});

const versionOf = Effect.fn("versionOf")(function* (cli: string, path: string) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const output = yield* spawner.string(ChildProcess.make(cli, ["--version"], { env: { PATH: path } }));
  return output.trim();
});

const makeFoldersOfLinks = Effect.fn("makeFoldersOfLinks")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const folder = yield* fs.makeTempDirectoryScoped();
  for (const name of ["system", "outside", "empty"]) yield* fs.makeDirectory(`${folder}/${name}`);
  yield* fs.symlink("/usr/bin/git", `${folder}/system/git`);
  yield* fs.symlink("/usr/sbin/chown", `${folder}/system/chown`);
  yield* fs.symlink("/usr/bin/git", `${folder}/outside/git`);
  yield* fs.symlink("/usr/local/bin/node", `${folder}/outside/node`);
  return folder;
});

describe("the folders and the launch of an instance", () => {
  beforeEach(() => {
    vi.stubEnv("COGWORK_SCENARIO_TEST", "1");
    vi.stubEnv("SHELL", "/bin/zsh");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.live("[SN-02] has its own Data folder, an empty home, and only the fake CLIs and system programs", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { folder, launch, remove } = yield* acquireInstance();
      const { COGWORK_HOME: dataFolder, HOME: home = "", PATH: path = "" } = launch.env;
      assert.match(folder, /^\/tmp\/cogwork-scenario-[^/]+$/);
      assert.strictEqual(dataFolder, `${folder}/data`);
      assert.strictEqual(home, `${folder}/home`);
      assert.deepStrictEqual(yield* fs.readDirectory(home), [".gitconfig"]);
      assert.isTrue(yield* isPathOfInstance(folder, path), path);
      for (const { cli, version } of fakeCliVersions) {
        assert.strictEqual(yield* versionOf(`${folder}/bin/${cli}`, path), version);
      }

      assert.notStrictEqual((yield* acquireInstance()).folder, folder);
      yield* Effect.promise(remove);
      assert.isFalse(yield* fs.exists(folder));
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live.each([
    { name: "takes the system folders", afterBin: systemFolders, expected: true },
    { name: "takes one folder of links to system programs", afterBin: ["system"], expected: true },
    { name: "refuses /usr/local/bin", afterBin: ["/usr/local/bin", ...systemFolders], expected: false },
    { name: "refuses a link to a different program", afterBin: ["outside"], expected: false },
    { name: "refuses a folder with no link", afterBin: ["empty"], expected: false },
  ])("the check of the PATH $name", ({ afterBin, expected }) =>
    Effect.gen(function* () {
      const folder = yield* makeFoldersOfLinks();
      const path = ["bin", ...afterBin].map((name) => (name.startsWith("/") ? name : `${folder}/${name}`));
      assert.strictEqual(yield* isPathOfInstance(folder, path.join(":")), expected);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[SN-05] gets no variable of the person, and does not use their keychain", () =>
    Effect.gen(function* () {
      const { launch } = yield* acquireInstance();
      assert.notProperty(launch.env, "COGWORK_SCENARIO_TEST");
      assert.include(launch.args, "--use-mock-keychain");
    }),
  );

  it.live("[SN-04] skips the login shell, and gets no shell", () =>
    Effect.gen(function* () {
      const { launch } = yield* acquireInstance();
      assert.propertyVal(launch.env, "COGWORK_SKIP_LOGIN_SHELL", "1");
      assert.notProperty(launch.env, "SHELL");
    }),
  );
});
