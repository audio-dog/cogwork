import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import type * as PlatformError from "effect/PlatformError";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { appearanceTheme, chatSendShortcut, gitBinaryPath, worktreeSubmodules } from "./setting-definitions";
import { SettingsStore, type SettingsWriteRefused } from "./settings-store";
import {
  fixtureLayer,
  settingsText,
  SettingsFixture,
  storeLayer,
  writeFile,
} from "./settings-store-fixtures";

const lines = (...text: ReadonlyArray<string>) => text.join("\n");

const light = settingsText({ "appearance.theme": "light" });
const noCommaOnLine2 = lines("{", '  "appearance.theme": "dark"', '  "chat.sendShortcut": "enter"', "}", "");

const machineState = Effect.gen(function* () {
  const store = yield* SettingsStore;
  const snapshot = yield* SubscriptionRef.get(store.snapshot);
  const theme = yield* store.get(appearanceTheme);
  return {
    theme: theme.value,
    source: theme.source,
    faultLine: Option.getOrNull(Option.map(snapshot.machine.fault, (fault) => fault.line)),
  };
});

/** One run of the daemon part. The scope of the layer ends with the effect, which stops each watch. */
const inOneDaemonRun = Effect.provide(Layer.fresh(storeLayer));

const machineText = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const fixture = yield* SettingsFixture;
  return yield* fs.readFileString(fixture.machineFile);
});

const refusal = (write: Effect.Effect<void, SettingsWriteRefused | PlatformError.PlatformError>) =>
  write.pipe(
    Effect.as("written"),
    Effect.catchTag("SettingsWriteRefused", (error) => Effect.succeed(error.reason)),
  );

describe("a Settings file that does not parse", () => {
  it.live("keeps the last good values, gives the line of the fault, and gets no write", () =>
    Effect.gen(function* () {
      const fixture = yield* SettingsFixture;
      yield* writeFile(fixture.machineFile, light);
      const result = yield* Effect.gen(function* () {
        const store = yield* SettingsStore;
        yield* writeFile(fixture.machineFile, noCommaOnLine2);
        const refused = yield* refusal(store.set(appearanceTheme, "dark", { _tag: "Machine" }));
        return { refused, state: yield* machineState, text: yield* machineText };
      }).pipe(inOneDaemonRun);
      assert.deepStrictEqual(result, {
        refused: "file-not-valid",
        state: { theme: "light", source: "machine", faultLine: 3 },
        text: noCommaOnLine2,
      });
    }).pipe(Effect.provide(fixtureLayer)),
  );

  it.live("has the same values after a restart, from the copy in cache/", () =>
    Effect.gen(function* () {
      const fixture = yield* SettingsFixture;
      yield* writeFile(fixture.machineFile, light);
      yield* machineState.pipe(inOneDaemonRun);
      yield* writeFile(fixture.machineFile, noCommaOnLine2);
      const afterRestart = yield* machineState.pipe(inOneDaemonRun);
      assert.deepStrictEqual(afterRestart, { theme: "light", source: "machine", faultLine: 3 });
      assert.strictEqual(yield* machineText, noCommaOnLine2);
    }).pipe(Effect.provide(fixtureLayer)),
  );

  it.live("gives the defaults when the file never had a good value", () =>
    Effect.gen(function* () {
      const fixture = yield* SettingsFixture;
      yield* writeFile(fixture.machineFile, noCommaOnLine2);
      const state = yield* machineState.pipe(inOneDaemonRun);
      assert.deepStrictEqual(state, { theme: "system", source: "default", faultLine: 3 });
    }).pipe(Effect.provide(fixtureLayer)),
  );
});

describe("a write of the daemon", () => {
  it.live("keeps the comments of the person at a set and at a reset", () =>
    Effect.gen(function* () {
      const fixture = yield* SettingsFixture;
      const text = lines("// My settings", "{", '  "appearance.theme": "dark" // at night', "}", "");
      yield* writeFile(fixture.machineFile, text);
      const texts = yield* Effect.gen(function* () {
        const store = yield* SettingsStore;
        yield* store.set(chatSendShortcut, "mod+enter", { _tag: "Machine" });
        const afterSet = yield* machineText;
        const shortcut = yield* store.get(chatSendShortcut);
        yield* store.reset(chatSendShortcut, { _tag: "Machine" });
        return { afterSet, shortcut: shortcut.value, afterReset: yield* machineText };
      }).pipe(inOneDaemonRun);
      assert.deepStrictEqual(texts, {
        afterSet: lines(
          "// My settings",
          "{",
          '  "appearance.theme": "dark", // at night',
          '  "chat.sendShortcut": "mod+enter"',
          "}",
          "",
        ),
        shortcut: "mod+enter",
        afterReset: text,
      });
    }).pipe(Effect.provide(fixtureLayer)),
  );

  it.live("makes the Settings file of a Project, with the address of its schema", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const fixture = yield* SettingsFixture;
      const resolved = yield* Effect.gen(function* () {
        const store = yield* SettingsStore;
        yield* store.set(worktreeSubmodules, "none", { _tag: "Project", project: fixture.project });
        return yield* store.get(worktreeSubmodules, fixture.project);
      }).pipe(inOneDaemonRun);
      assert.deepStrictEqual(
        { value: resolved.value, source: resolved.source },
        { value: "none", source: "project" },
      );
      assert.strictEqual(
        yield* fs.readFileString(fixture.projectOverlayFile),
        lines(
          "{",
          '  "$schema": "../../cache/schemas/project-settings.schema.json",',
          '  "worktree.submodules": "none"',
          "}",
          "",
        ),
      );
    }).pipe(Effect.provide(fixtureLayer)),
  );

  it.live("refuses a Scope that the definition does not name, and a value that is not valid", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const fixture = yield* SettingsFixture;
      const refused = yield* Effect.gen(function* () {
        const store = yield* SettingsStore;
        const project = { _tag: "Project", project: fixture.project } as const;
        return {
          scope: yield* refusal(store.set(gitBinaryPath, "/usr/bin/git", project)),
          value: yield* refusal(store.set(gitBinaryPath, "", { _tag: "Machine" })),
        };
      }).pipe(inOneDaemonRun);
      assert.deepStrictEqual(refused, { scope: "scope-not-permitted", value: "value-not-valid" });
      assert.isFalse(yield* fs.exists(fixture.machineFile));
      assert.isFalse(yield* fs.exists(fixture.projectOverlayFile));
    }).pipe(Effect.provide(fixtureLayer)),
  );
});
