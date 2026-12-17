import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import * as Schedule from "effect/Schedule";

import { prototypeRegistry } from "./setting-definitions";
import { ProjectId } from "./settings-snapshot";
import { layer as settingsStoreLayer } from "./settings-store";

export class ProofFailure extends Data.TaggedError("ProofFailure")<{ readonly message: string }> {}

/** A new Data folder and a new Project folder for one proof. The store makes the Data folder. */
export class SettingsFixture extends Context.Service<
  SettingsFixture,
  {
    readonly dataFolder: string;
    readonly projectFolder: string;
    readonly otherFolder: string;
    readonly project: ProjectId;
    readonly machineFile: string;
    readonly keybindingsFile: string;
    readonly projectOverlayFile: string;
    readonly projectFile: string;
    readonly lastGoodMachine: string;
  }
>()("@cogwork/settings-prototype/settings-store-fixtures/SettingsFixture") {}

const project = ProjectId.make("0193e5a0-7c1e-7000-8000-000000000001");

export const fixtureLayer = Layer.effect(
  SettingsFixture,
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const root = yield* fs.realPath(
      yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-settings-prototype-" }),
    );
    const dataFolder = path.join(root, "data");
    const projectFolder = path.join(root, "project");
    const otherFolder = path.join(root, "dotfiles");
    yield* fs.makeDirectory(projectFolder);
    yield* fs.makeDirectory(otherFolder);
    return {
      dataFolder,
      projectFolder,
      otherFolder,
      project,
      machineFile: path.join(dataFolder, "settings.jsonc"),
      keybindingsFile: path.join(dataFolder, "keybindings.jsonc"),
      projectOverlayFile: path.join(dataFolder, "projects", project, "settings.jsonc"),
      projectFile: path.join(projectFolder, ".cogwork", "settings.jsonc"),
      lastGoodMachine: path.join(dataFolder, "cache", "settings", "machine.json"),
    };
  }),
).pipe(Layer.provideMerge(NodeServices.layer));

/** The store on the folders of the fixture. A proof starts it after it prepared the disk. */
export const storeLayer = Layer.unwrap(
  Effect.map(SettingsFixture, (fixture) =>
    settingsStoreLayer({
      dataFolder: fixture.dataFolder,
      projects: [{ id: fixture.project, folder: fixture.projectFolder }],
      registry: prototypeRegistry,
    }),
  ),
);

/** Reads again until the value is as expected. A change on the disk reaches the store after the watch and the debounce. */
export const eventually = <A, R>(
  what: string,
  read: Effect.Effect<A, never, R>,
  expected: (value: A) => boolean,
) =>
  read.pipe(
    Effect.repeat({ until: expected, schedule: Schedule.spaced("20 millis") }),
    Effect.timeoutOrElse({
      duration: "5 seconds",
      orElse: () =>
        Effect.flatMap(read, (last) =>
          Effect.fail(new ProofFailure({ message: `${what}. The last value was ${JSON.stringify(last)}.` })),
        ),
    }),
  );

export const settingsText = (values: Readonly<Record<string, unknown>>) =>
  `${JSON.stringify(values, null, 2)}\n`;

export const writeFile = Effect.fn("SettingsFixture.writeFile")(function* (file: string, text: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.makeDirectory(path.dirname(file), { recursive: true });
  yield* fs.writeFileString(file, text);
});

/** The save of an editor that writes a new file and renames it onto the old one. */
export const saveByRename = Effect.fn("SettingsFixture.saveByRename")(function* (file: string, text: string) {
  const fs = yield* FileSystem.FileSystem;
  yield* fs.writeFileString(`${file}.editor-swap`, text);
  yield* fs.rename(`${file}.editor-swap`, file);
});

/** The save of an editor that moves the old file to a backup, writes a new file, and removes the backup. */
export const saveWithBackup = Effect.fn("SettingsFixture.saveWithBackup")(function* (
  file: string,
  text: string,
) {
  const fs = yield* FileSystem.FileSystem;
  yield* fs.rename(file, `${file}~`);
  yield* fs.writeFileString(file, text);
  yield* fs.remove(`${file}~`);
});

export const run = Effect.fn("SettingsFixture.run")(function* (
  cwd: string,
  command: string,
  ...args: ReadonlyArray<string>
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const exitCode = yield* spawner.exitCode(ChildProcess.make(command, args, { cwd }));
  if (exitCode !== 0) {
    return yield* new ProofFailure({ message: `${command} ${args.join(" ")} ended with ${exitCode}` });
  }
});

export const programExists = (command: string) =>
  run(".", command, "--version").pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );
