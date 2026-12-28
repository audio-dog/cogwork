import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, FileSystem } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

import { leaveOut, type ProgramsOptions, type ProgramsVerbs } from "./abilities/programs.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { acquireInstance } from "./acquire-instance.ts";
import { daemonEnvironment } from "./daemon-environment.mjs";
import { foldersWith } from "./folders-with.ts";
import { prepareInstance } from "./instance.mjs";
import { rejectionOf } from "./rejection-of.ts";
import type { Cogwork, CogworkOptions } from "./start-cogwork.mjs";

const systemFolders = ["/usr/bin", "/bin", "/usr/sbin", "/sbin"];

const acquire = (options: CogworkOptions & ProgramsOptions) => acquireCogwork<ProgramsVerbs>(options);

const prepare = (options: CogworkOptions & ProgramsOptions) => prepareInstance(undefined, options);

const readDaemonPath = Effect.fn("readDaemonPath")(function* ({ dataFolder, send }: Cogwork) {
  yield* Effect.promise(() => send("GetStatus"));
  const { PATH = "" } = yield* Effect.promise(() => daemonEnvironment(dataFolder));
  return PATH.split(":");
});

const run = Effect.fn("run")(function* (
  folders: ReadonlyArray<string>,
  name: string,
  args: ReadonlyArray<string>,
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  return yield* spawner.string(ChildProcess.make(name, args, { env: { PATH: folders.join(":") } }));
});

describe("the programs of an instance", () => {
  it.live("[AS-2335] starts with no `git`, and puts it back and takes it out while the app runs", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const cogwork = yield* acquire({ programs: { without: ["git"] } });
      const { instanceFolder, program } = cogwork;
      const folders = yield* readDaemonPath(cogwork);
      const [bin = "", links = ""] = folders;
      assert.lengthOf(folders, 2);
      assert.strictEqual(bin, `${instanceFolder}/bin`);
      assert.match(links, new RegExp(`^${instanceFolder}/[^/]+$`));

      assert.deepStrictEqual(yield* foldersWith(folders, "git"), []);
      assert.include(yield* run(folders, "ls", ["/"]), "usr");

      yield* Effect.promise(() => program("git", true));
      assert.match(yield* run(folders, "git", ["--version"]), /^git version /);
      yield* Effect.promise(() => program("git", false));
      yield* Effect.promise(() => program("git", false));
      assert.strictEqual((yield* Effect.flip(run(folders, "git", ["--version"]))).reason._tag, "NotFound");

      yield* fs.symlink("/usr/bin/true", `${bin}/ls`);
      yield* Effect.promise(() => program("ls", false));
      assert.deepStrictEqual(yield* foldersWith(folders, "ls"), [links]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2335] adds folders of the home folder to the `PATH`, and keeps the system programs", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquire({ path: { first: [".local/bin"], last: ["tools"] } });
      const { homeFolder, instanceFolder, needsProgram, program } = cogwork;
      const folders = yield* readDaemonPath(cogwork);
      const added = [`${homeFolder}/.local/bin`, `${homeFolder}/tools`];
      assert.deepStrictEqual(folders.slice(0, 2), [added[0], `${instanceFolder}/bin`]);
      assert.strictEqual(folders.at(-1), added[1]);
      assert.include(yield* run(folders, "ls", ["/"]), "usr");
      const fs = yield* FileSystem.FileSystem;
      for (const folder of added) assert.isTrue(yield* fs.exists(folder), folder);

      yield* Effect.promise(() => program("codex", false));
      assert.deepStrictEqual(yield* foldersWith(folders, "codex"), []);
      yield* Effect.promise(() => program("codex", true));
      assert.strictEqual(yield* run(folders, "codex", ["--version"]), "codex-cli 1.0.0\n");

      assert.propertyVal(
        yield* rejectionOf(() => program("git", false)),
        "message",
        "The program `git` is in the system folders. Give the test the option `programs`, for example `programs: { without: [] }`.",
      );
      assert.propertyVal(
        yield* rejectionOf(() => program("no-such-program", true)),
        "message",
        "The instance has no program `no-such-program`.",
      );

      assert.doesNotThrow(() => needsProgram("python3"));
      assert.throws(() => needsProgram("no-such-program"), /`no-such-program`.*the machine does not have it/);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live.each([{ folder: "/opt/bin" }, { folder: "tools/../../bin" }])(
    "[AS-2335] does not start with the folder $folder in `path`",
    ({ folder }) =>
      Effect.gen(function* () {
        assert.propertyVal(
          yield* rejectionOf(() => prepare({ path: { last: ["tools", folder] } })),
          "message",
          `The option \`path\` cannot have the folder "${folder}". It takes a path below the home folder, with no \`..\`.`,
        );
      }),
  );

  it.live(
    "[AS-2335] `leaveOut` takes the programs of each call out, and changes nothing for no program",
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const prepared = yield* acquireInstance();
        const folder = `${prepared.folder}/scenario`;
        yield* fs.makeDirectory(folder);
        const bin = `${folder}/bin`;
        const instance = { ...prepared, folder, bin, path: [bin, ...systemFolders] };
        leaveOut(instance, ["no-such-program"]);
        assert.deepStrictEqual(instance.path, [instance.bin, ...systemFolders]);
        const last = `${folder}/tools`;
        instance.path = [...instance.path, last];

        leaveOut(instance, ["git"]);
        leaveOut(instance, ["no-such-program", "ls"]);
        assert.lengthOf(instance.path, 3);
        assert.strictEqual(instance.path[0], instance.bin);
        assert.strictEqual(instance.path[2], last);
        assert.deepStrictEqual(yield* foldersWith(instance.path, "git"), []);
        assert.deepStrictEqual(yield* foldersWith(instance.path, "ls"), []);
        assert.lengthOf(yield* foldersWith(instance.path, "cat"), 1);
      }).pipe(Effect.provide(NodeServices.layer)),
  );
});
