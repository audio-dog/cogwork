import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, FileSystem } from "effect";

import editors, { editorCommands, type EditorsVerbs } from "./abilities/editors.mjs";
import type { ProgramsVerbs } from "./abilities/programs.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { acquireInstance } from "./acquire-instance.ts";
import { daemonEnvironment } from "./daemon-environment.mjs";
import { foldersWith } from "./folders-with.ts";
import { rejectionOf } from "./rejection-of.ts";
import type { Cogwork } from "./start-cogwork.mjs";
import { startProgram } from "./system-calls-probe.mjs";

type EditorCogwork = Cogwork & EditorsVerbs & ProgramsVerbs;

const readDaemon = Effect.fn("readDaemon")(function* ({ dataFolder, send }: Cogwork) {
  yield* Effect.promise(() => send("GetStatus"));
  // The script of `NODE_OPTIONS` writes the ID of its process as the ID of the daemon. The daemon gives it to no program.
  const { NODE_OPTIONS: _, ...env } = yield* Effect.promise(() => daemonEnvironment(dataFolder));
  return { env, folders: env.PATH?.split(":") ?? [] };
});

const run = (env: NodeJS.ProcessEnv, command: string, args: ReadonlyArray<string>) =>
  Effect.promise(() => startProgram(env, command, args).ended);

const systemCalls = (cogwork: Cogwork) => Effect.promise(() => cogwork.systemCalls());

const editorsOf = (folders: ReadonlyArray<string>) =>
  Effect.filter(editorCommands, (command) =>
    foldersWith(folders, command).pipe(Effect.map(({ length }) => length > 0)),
  );

const checkFileManager = Effect.fn("checkFileManager")(function* (cogwork: Cogwork, env: NodeJS.ProcessEnv) {
  const args = ["/nonexistent/a folder"];
  yield* run(env, "open", args);
  yield* run(env, "xdg-open", args);
  assert.deepStrictEqual<ReadonlyArray<object>>(yield* systemCalls(cogwork), [
    { kind: "program", program: "open", event: "start", args, cwd: "/" },
    { kind: "program", program: "open", event: "end", args, cwd: "/" },
    { kind: "program", program: "xdg-open", event: "start", args, cwd: "/" },
    { kind: "program", program: "xdg-open", event: "end", args, cwd: "/" },
  ]);
  assert.include(yield* run(env, "xdg-mime", ["query", "default", "inode/directory"]), {
    output: "org.gnome.Nautilus.desktop\n",
    exitCode: 0,
  });
});

const checkEditors = Effect.fn("checkEditors")(function* (
  cogwork: EditorCogwork,
  env: NodeJS.ProcessEnv,
  folders: ReadonlyArray<string>,
) {
  const { editor, instanceFolder, program } = cogwork;
  const listed = (yield* systemCalls(cogwork)).length;
  const args = ["--new", "a file.md"];
  yield* Effect.promise(() => editor({ command: "zed" }));
  assert.include(yield* run(env, "zed", args), { output: "", exitCode: 0 });

  yield* Effect.promise(() => editor({ command: "code", fails: true }));
  assert.deepStrictEqual(yield* foldersWith(folders, "code"), [`${instanceFolder}/bin`]);
  assert.propertyVal(yield* rejectionOf(() => startProgram(env, "code", args).ended), "code", "ENOENT");
  assert.deepStrictEqual<ReadonlyArray<object>>((yield* systemCalls(cogwork)).slice(listed), [
    { kind: "editor", program: "zed", args, cwd: "/" },
  ]);

  yield* Effect.promise(() => editor({ command: "code" }));
  assert.include(yield* run(env, "code", ["--version"]), { output: "", exitCode: 0 });
  assert.include(yield* run(env, "zed", ["--version"]), { output: "Zed 1.0.0\n", exitCode: 0 });

  assert.propertyVal(
    yield* rejectionOf(() => editor({ command: "ls", fails: true })),
    "message",
    'A different folder of the `PATH` has `ls`, and a start finds that one. Give the test the option `programs: { without: ["ls"] }`.',
  );
  assert.propertyVal(
    yield* rejectionOf(() => editor({ command: "../home/.gitconfig" })),
    "message",
    '`command` is the name of a program, and not a path. It got "../home/.gitconfig".',
  );

  yield* Effect.promise(() => program("zed", false));
  assert.deepStrictEqual(yield* foldersWith(folders, "zed"), []);
});

describe("the editors of an instance", () => {
  it.live("[AS-2336] starts with no editor, and lists the starts of an editor and of the file manager", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork<EditorsVerbs & ProgramsVerbs>();
      const { env, folders } = yield* readDaemon(cogwork);
      assert.deepStrictEqual(yield* editorsOf(folders), []);
      assert.propertyVal(env, "COGWORK_SKIP_INSTALLED_EDITORS", "1");
      yield* checkFileManager(cogwork, env);
      yield* checkEditors(cogwork, env, folders);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2336] takes the editors of the machine out of the `PATH`", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const machine = yield* fs.makeTempDirectoryScoped();
      for (const name of ["code", "zeditor"]) yield* fs.symlink("/usr/bin/true", `${machine}/${name}`);
      const prepared = yield* acquireInstance();
      const folder = `${prepared.folder}/on-machine-with-editors`;
      const bin = `${folder}/bin`;
      yield* fs.makeDirectory(bin, { recursive: true });
      const instance = { ...prepared, folder, bin, path: [bin, machine] };
      yield* Effect.promise(() => Promise.resolve(editors.prepare?.(instance, {})));
      assert.deepStrictEqual(yield* editorsOf(instance.path), []);
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
