import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { acquireCogwork } from "./acquire-cogwork.ts";
import { askForProcess, readCloseToHide, readText, startShell, writeText } from "./files-and-git-probe.mjs";
import { rejectionOf } from "./rejection-of.ts";
import { liveHarness, readMainProcess } from "./start-cogwork-probe.mjs";
import { applicationOf, type Cogwork } from "./start-cogwork.mjs";

const homeFiles = { ".zshrc": "export EDITOR=true\n", ".claude/settings.json": '{ "model": "opus" }' };

const read = (file: string) => Effect.promise(() => readText(file));

const write = (file: string, text: string) => Effect.promise(() => writeText(file, text));

const checkHome = Effect.fn("checkHome")(function* (cogwork: Cogwork) {
  const { homeFolder } = cogwork;
  for (const [key, text] of Object.entries(homeFiles)) {
    assert.strictEqual(yield* read(`${homeFolder}/${key}`), text);
  }
  const { environment } = yield* Effect.promise(() => readMainProcess(applicationOf(cogwork)));
  assert.strictEqual(environment.HOME, homeFolder);

  yield* write(`${homeFolder}/.cursor/plugins/one.json`, "{");
  assert.strictEqual(yield* read(`${homeFolder}/.cursor/plugins/one.json`), "{");
});

const originsOf = (settings: string) => [
  ...new Set(settings.split("\n").map((line) => line.split("\t").at(0))),
];

const checkGit = Effect.fn("checkGit")(function* ({ git, github, homeFolder, instanceFolder }: Cogwork) {
  const run = (folder: string, ...args: ReadonlyArray<string>) => Effect.promise(() => git(folder, ...args));
  const { checkout } = github;
  yield* run(checkout, "switch", "-c", "change");
  yield* write(`${checkout}/change.txt`, "A change\n");
  yield* run(checkout, "add", "change.txt");
  yield* run(checkout, "commit", "-m", "A change");
  yield* run(checkout, "push", "origin", "change");
  const commit = yield* run(checkout, "rev-parse", "HEAD");
  assert.strictEqual(yield* run(checkout, "ls-remote", "origin", "change"), `${commit}\trefs/heads/change`);

  const homeConfig = `file:${homeFolder}/.gitconfig`;
  const list = ["config", "--list", "--show-origin"];
  assert.deepStrictEqual(originsOf(yield* run(instanceFolder, ...list)), [homeConfig]);
  assert.deepStrictEqual(originsOf(yield* run(checkout, ...list)), [homeConfig, "file:.git/config"]);

  const failure = yield* rejectionOf(() => git(checkout, "switch", "no-branch"));
  assert.propertyVal(
    failure,
    "message",
    "`git switch no-branch` ended with the code 128: fatal: invalid reference: no-branch",
  );
  assert.propertyVal(
    yield* rejectionOf(() => git(checkout, "ls-remote", "ssh://git@example.invalid/one.git")),
    "message",
    "`git ls-remote ssh://git@example.invalid/one.git` ended with the code 128: fatal: transport 'ssh' not allowed",
  );
  const noFolder = `${instanceFolder}/scenario/none`;
  assert.propertyVal(
    yield* rejectionOf(() => git(noFolder, "status")),
    "message",
    `Git needs the absolute path of a folder that exists. It got "${noFolder}".`,
  );
});

const checkProcess = Effect.fn("checkProcess")(function* ({ instanceFolder }: Cogwork) {
  const file = `${instanceFolder}/scenario/shell.pid`;
  const shell = yield* Effect.promise(() => startShell(file));
  const id = Number(yield* read(file));
  assert.strictEqual(id, shell.pid);
  assert.isTrue(yield* Effect.promise(() => askForProcess(id)));
  yield* Effect.promise(() => shell.end());
  assert.propertyVal(yield* rejectionOf(() => askForProcess(id)), "code", "ESRCH");
});

const belowFolder = "A key is a path below the folder, and it has no `..`.";
const signInLink = "In a live run, the fixture links that path to the sign-in of the person.";
const fixtureFile = "The fixture writes that file. Change it with Node after the start.";
const signedIn = { ...liveHarness, signIn: [".codex/auth.json", "Library/Keychains"] };

const refusedKeys = [
  { option: "dataFiles", key: "desktop/../../out.json", live: undefined, reason: belowFolder },
  { option: "dataFiles", key: "/out.json", live: undefined, reason: belowFolder },
  { option: "homeFiles", key: "../out.json", live: undefined, reason: belowFolder },
  { option: "homeFiles", key: ".gitconfig", live: undefined, reason: fixtureFile },
  { option: "homeFiles", key: ".codex/auth.json", live: signedIn, reason: signInLink },
  { option: "homeFiles", key: "Library/Keychains/login.keychain-db", live: signedIn, reason: signInLink },
];

describe("the files and the Git of an instance", () => {
  it.live("[AS-2303] starts from the files of `dataFiles`, also from a text that does not parse", () =>
    Effect.gen(function* () {
      const { dataFolder, window } = yield* acquireCogwork({
        dataFiles: {
          "desktop/window-preferences.json": '{ "closeToHide": false }',
          "settings.jsonc": "{",
        },
      });
      assert.isFalse(yield* Effect.promise(() => readCloseToHide(window)));
      assert.strictEqual(yield* read(`${dataFolder}/settings.jsonc`), "{");
    }),
  );

  it.live(
    "[AS-2329] gives the home folder and the Git of the instance, and Node reads if a process runs",
    () =>
      Effect.gen(function* () {
        const cogwork = yield* acquireCogwork({ homeFiles });
        yield* checkHome(cogwork);
        yield* checkGit(cogwork);
        yield* checkProcess(cogwork);
      }),
  );

  it.live.each(refusedKeys)(
    "[AS-2303, AS-2329] does not start with the key $key of `$option`",
    ({ option, key, live, reason }) =>
      Effect.gen(function* () {
        const defect = yield* acquireCogwork({ live, [option]: { [key]: "{}" } }).pipe(
          Effect.scoped,
          Effect.as({ message: "The app started." }),
          Effect.catchDefect(Effect.succeed),
        );
        assert.propertyVal(
          defect,
          "message",
          `The option \`${option}\` cannot have the key "${key}". ${reason}`,
        );
      }),
  );
});
