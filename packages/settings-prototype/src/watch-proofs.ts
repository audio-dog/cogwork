import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import type { ChildProcessSpawner } from "effect/process";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { appearanceTheme, worktreeSubmodules } from "./setting-definitions";
import { SettingsStore } from "./settings-store";
import {
  eventually,
  fixtureLayer,
  programExists,
  run,
  saveByRename,
  saveWithBackup,
  settingsText,
  SettingsFixture,
  storeLayer,
  writeFile,
  type ProofFailure,
} from "./settings-store-fixtures";

type ProofError = ProofFailure | PlatformError.PlatformError;
type Disk = SettingsFixture | FileSystem.FileSystem | Path.Path | ChildProcessSpawner.ChildProcessSpawner;

/** One case of the watch. `prepare` runs before the daemon starts, and `prove` runs while it watches. */
export interface WatchProof {
  readonly name: string;
  readonly prepare: Effect.Effect<void, ProofError, Disk>;
  readonly prove: Effect.Effect<"proved" | "skipped", ProofError, Disk | SettingsStore>;
}

const theme = (value: string) => settingsText({ "appearance.theme": value });
const submodules = (value: string) => settingsText({ "worktree.submodules": value });

const themeIs = (expected: string) =>
  eventually(
    `The theme must become ${expected}`,
    Effect.flatMap(SettingsStore, (store) => store.get(appearanceTheme)),
    (resolved) => resolved.value === expected,
  );

const submodulesAre = (expected: string, source: string) =>
  eventually(
    `The submodule setting of the Project must become ${expected} from ${source}`,
    Effect.gen(function* () {
      const store = yield* SettingsStore;
      const fixture = yield* SettingsFixture;
      return yield* store.get(worktreeSubmodules, fixture.project);
    }),
    (resolved) => resolved.value === expected && resolved.source === source,
  );

const machineFault = Effect.gen(function* () {
  const store = yield* SettingsStore;
  const snapshot = yield* SubscriptionRef.get(store.snapshot);
  return Option.getOrNull(Option.map(snapshot.machine.fault, (fault) => fault.line));
});

const withMachineFile = <E, R>(use: (file: string) => Effect.Effect<unknown, E, R>) =>
  Effect.flatMap(SettingsFixture, (fixture) => use(fixture.machineFile));

const proved = Effect.as("proved" as const);

const git = (...args: ReadonlyArray<string>) =>
  Effect.flatMap(SettingsFixture, (fixture) => run(fixture.projectFolder, "git", ...args));

const commitProjectFile = (value: string, message: string) =>
  Effect.gen(function* () {
    const fixture = yield* SettingsFixture;
    yield* writeFile(fixture.projectFile, submodules(value));
    yield* git("add", "--all");
    yield* git("commit", "--quiet", "--message", message);
  });

const prepareRepository = Effect.gen(function* () {
  const fixture = yield* SettingsFixture;
  const path = yield* Path.Path;
  const fs = yield* FileSystem.FileSystem;
  const remote = path.join(fixture.otherFolder, "remote.git");
  const colleague = path.join(fixture.otherFolder, "colleague");
  yield* git("init", "--quiet", "--initial-branch", "no-project-file");
  yield* git("config", "user.email", "prototype@example.invalid");
  yield* git("config", "user.name", "Prototype");
  yield* writeFile(path.join(fixture.projectFolder, "README.md"), "A Project.\n");
  yield* git("add", "--all");
  yield* git("commit", "--quiet", "--message", "A Project with no Project file");
  yield* git("checkout", "--quiet", "-b", "other");
  yield* commitProjectFile("top-level", "The Project file of the other branch");
  yield* git("checkout", "--quiet", "-b", "main");
  yield* commitProjectFile("none", "The Project file of main");
  yield* run(fixture.otherFolder, "git", "clone", "--quiet", "--bare", fixture.projectFolder, remote);
  yield* git("remote", "add", "origin", remote);
  yield* git("fetch", "--quiet", "origin");
  yield* git("branch", "--quiet", "--set-upstream-to", "origin/main", "main");
  yield* run(fixture.otherFolder, "git", "clone", "--quiet", "--branch", "main", remote, colleague);
  yield* run(colleague, "git", "config", "user.email", "colleague@example.invalid");
  yield* run(colleague, "git", "config", "user.name", "Colleague");
  yield* fs.writeFileString(path.join(colleague, ".cogwork", "settings.jsonc"), submodules("top-level"));
  yield* run(
    colleague,
    "git",
    "commit",
    "--quiet",
    "--all",
    "--message",
    "The team changes the Project file",
  );
  yield* run(colleague, "git", "push", "--quiet", "origin", "main");
});

const nothing = Effect.void;

export const watchProofs: ReadonlyArray<WatchProof> = [
  {
    name: "a new file",
    prepare: nothing,
    prove: Effect.gen(function* () {
      yield* themeIs("system");
      yield* withMachineFile((file) => writeFile(file, theme("dark")));
      yield* themeIs("dark");
    }).pipe(proved),
  },
  {
    name: "a save in place",
    prepare: withMachineFile((file) => writeFile(file, theme("light"))),
    prove: Effect.gen(function* () {
      yield* themeIs("light");
      yield* withMachineFile((file) => writeFile(file, theme("dark")));
      yield* themeIs("dark");
      yield* withMachineFile((file) => writeFile(file, theme("light")));
      yield* themeIs("light");
    }).pipe(proved),
  },
  {
    name: "a save by rename, and then a save in place",
    prepare: withMachineFile((file) => writeFile(file, theme("light"))),
    prove: Effect.gen(function* () {
      yield* withMachineFile((file) => saveByRename(file, theme("dark")));
      yield* themeIs("dark");
      yield* withMachineFile((file) => saveByRename(file, theme("light")));
      yield* themeIs("light");
      yield* withMachineFile((file) => writeFile(file, theme("dark")));
      yield* themeIs("dark");
    }).pipe(proved),
  },
  {
    name: "a save that moves the old file to a backup",
    prepare: withMachineFile((file) => writeFile(file, theme("light"))),
    prove: Effect.gen(function* () {
      yield* withMachineFile((file) => saveWithBackup(file, theme("dark")));
      yield* themeIs("dark");
      yield* withMachineFile((file) => saveWithBackup(file, theme("light")));
      yield* themeIs("light");
    }).pipe(proved),
  },
  {
    name: "a save by Vim",
    prepare: withMachineFile((file) => writeFile(file, theme("light"))),
    prove: Effect.gen(function* () {
      if (!(yield* programExists("vim"))) return "skipped" as const;
      const fixture = yield* SettingsFixture;
      const substitute = (from: string, to: string) =>
        run(
          fixture.dataFolder,
          "vim",
          "-u",
          "NONE",
          "-es",
          "-c",
          `%s/${from}/${to}/`,
          "-c",
          "wq",
          fixture.machineFile,
        );
      yield* themeIs("light");
      yield* substitute("light", "dark");
      yield* themeIs("dark");
      yield* substitute("dark", "light");
      yield* themeIs("light");
      return "proved" as const;
    }),
  },
  {
    name: "a deleted file, and then a new file",
    prepare: withMachineFile((file) => writeFile(file, theme("light"))),
    prove: Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      yield* themeIs("light");
      yield* withMachineFile((file) => fs.remove(file));
      yield* themeIs("system");
      yield* withMachineFile((file) => writeFile(file, theme("dark")));
      yield* themeIs("dark");
    }).pipe(proved),
  },
  {
    name: "a file that does not parse, and then its repair",
    prepare: withMachineFile((file) => writeFile(file, theme("light"))),
    prove: Effect.gen(function* () {
      yield* themeIs("light");
      yield* withMachineFile((file) => writeFile(file, '{\n  "appearance.theme": "dark"\n  "x": 1\n}\n'));
      yield* eventually("The fault must have line 3", machineFault, (line) => line === 3);
      yield* themeIs("light");
      yield* withMachineFile((file) => writeFile(file, theme("dark")));
      yield* themeIs("dark");
      yield* eventually("The fault must go", machineFault, (line) => line === null);
    }).pipe(proved),
  },
  {
    name: "a Project folder in projects/ that does not exist yet",
    prepare: nothing,
    prove: Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const fixture = yield* SettingsFixture;
      yield* submodulesAre("recursive", "default");
      yield* writeFile(fixture.projectOverlayFile, submodules("none"));
      yield* submodulesAre("none", "project");
      yield* fs.remove(path.join(fixture.dataFolder, "projects"), { recursive: true });
      yield* submodulesAre("recursive", "default");
      yield* writeFile(fixture.projectOverlayFile, submodules("top-level"));
      yield* submodulesAre("top-level", "project");
      yield* saveByRename(fixture.projectOverlayFile, submodules("none"));
      yield* submodulesAre("none", "project");
    }).pipe(proved),
  },
  {
    name: "a Project file whose .cogwork folder does not exist yet",
    prepare: nothing,
    prove: Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const fixture = yield* SettingsFixture;
      yield* submodulesAre("recursive", "default");
      yield* writeFile(fixture.projectFile, submodules("none"));
      yield* submodulesAre("none", "projectFile");
      yield* saveByRename(fixture.projectFile, submodules("top-level"));
      yield* submodulesAre("top-level", "projectFile");
      yield* fs.remove(path.dirname(fixture.projectFile), { recursive: true });
      yield* submodulesAre("recursive", "default");
      yield* writeFile(fixture.projectFile, submodules("none"));
      yield* submodulesAre("none", "projectFile");
    }).pipe(proved),
  },
  {
    name: "a Project file that Git replaces at a checkout and at a pull",
    prepare: prepareRepository,
    prove: Effect.gen(function* () {
      yield* submodulesAre("none", "projectFile");
      yield* git("checkout", "--quiet", "other");
      yield* submodulesAre("top-level", "projectFile");
      yield* git("checkout", "--quiet", "no-project-file");
      yield* submodulesAre("recursive", "default");
      yield* git("checkout", "--quiet", "main");
      yield* submodulesAre("none", "projectFile");
      yield* git("pull", "--quiet", "--ff-only");
      yield* submodulesAre("top-level", "projectFile");
    }).pipe(proved),
  },
  {
    name: "a machine file that is a symbolic link to a file in another folder",
    prepare: Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const fixture = yield* SettingsFixture;
      const target = path.join(fixture.otherFolder, "cogwork-settings.jsonc");
      yield* writeFile(target, theme("light"));
      yield* fs.makeDirectory(fixture.dataFolder, { recursive: true });
      yield* fs.symlink(target, fixture.machineFile);
    }),
    prove: Effect.gen(function* () {
      const path = yield* Path.Path;
      const fixture = yield* SettingsFixture;
      const target = path.join(fixture.otherFolder, "cogwork-settings.jsonc");
      yield* themeIs("light");
      yield* writeFile(target, theme("dark"));
      yield* themeIs("dark");
      yield* saveByRename(target, theme("light"));
      yield* themeIs("light");
    }).pipe(proved),
  },
];

/** Makes a new Data folder and a new Project folder, prepares the disk, starts the daemon part, and runs the proof. */
export const runWatchProof = (proof: WatchProof) =>
  Effect.gen(function* () {
    yield* proof.prepare;
    return yield* proof.prove.pipe(Effect.provide(storeLayer));
  }).pipe(Effect.provide(fixtureLayer));
