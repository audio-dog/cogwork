import { defineSetting, type SettingsFileProblem } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { readSettingsFile } from "./settings-files";
import { layer as settingsStoreLayer, SettingsStore } from "./settings-store";

const lines = (...text: ReadonlyArray<string>) => text.join("\n");

const shortcut = defineSetting({
  key: "test.shortcut",
  schema: Schema.Literals(["enter", "mod+enter"]),
  default: "enter",
  scopes: ["SettingsProfile"],
  title: "Shortcut",
  description: "An example.",
  expected: "a shortcut",
});

class TestFiles extends Context.Service<
  TestFiles,
  { readonly settings: string; readonly keybindings: string }
>()("@cogwork/engine/settings/settings-store.test/TestFiles") {
  static readonly layer = Layer.effect(
    TestFiles,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-settings-store-" });
      return {
        settings: path.join(root, "settings.jsonc"),
        keybindings: path.join(root, "keybindings.jsonc"),
      };
    }),
  ).pipe(Layer.provideMerge(NodeServices.layer));
}

const write = Effect.fn("test.write")(function* (file: string, text: string) {
  const fs = yield* FileSystem.FileSystem;
  yield* fs.writeFileString(file, text);
});

const putFolderInPlaceOf = Effect.fn("test.putFolderInPlaceOf")(function* (file: string) {
  const fs = yield* FileSystem.FileSystem;
  yield* fs.remove(file, { force: true });
  yield* fs.makeDirectory(file);
});

const startStore = Effect.fn("test.startStore")(function* () {
  const context = yield* Layer.build(settingsStoreLayer(yield* TestFiles));
  return Context.get(context, SettingsStore);
});

const stateNow = (store: SettingsStore["Service"]) =>
  Effect.map(Stream.runHead(store.snapshot), Option.getOrThrow);

const unknownKey = (key: string, line: number): SettingsFileProblem => ({
  kind: "UnknownKey",
  file: "machine",
  key,
  message: "Cogwork has no setting with this key. The key is ignored.",
  line,
});

const $schema = "./cache/schemas/settings.schema.json";

const settingsFile = {
  kind: "machine",
  name: "settings",
  root: "object",
  text: lines(
    "{",
    `  "$schema": "${$schema}",`,
    "  // Send with a modifier",
    '  "test.shortcut": "mod+enter",',
    '  "test.other": 1',
    "}",
  ),
  read: {
    values: { $schema, "test.shortcut": "mod+enter", "test.other": 1 },
    lines: new Map([
      ["$schema", 2],
      ["test.shortcut", 4],
      ["test.other", 5],
    ]),
  },
  state: {
    values: { "test.shortcut": "mod+enter", "test.other": 1 },
    problems: [unknownKey("test.shortcut", 4), unknownKey("test.other", 5)],
  },
  empty: { values: {}, lines: new Map() },
  emptyState: { values: {}, problems: [] },
  notParsed: lines("{", '  "test.shortcut": "enter"', '  "test.other": 2', "}"),
  wrongRoot: { text: "[]", message: "The file must hold one object" },
} as const;

const keybindingsFile = {
  kind: "keybindings",
  name: "keybindings",
  root: "list",
  text: lines("[", '  { "key": "mod+k" }, // the palette', '  { "key": "mod+j" }', "]"),
  read: { values: [{ key: "mod+k" }, { key: "mod+j" }], lines: [2, 3] },
  state: { values: [{ key: "mod+k" }, { key: "mod+j" }], problems: [] },
  empty: { values: [], lines: [] },
  emptyState: { values: [], problems: [] },
  notParsed: lines("[", '  { "key": "mod+k" }', '  { "key": "mod+j" }', "]"),
  wrongRoot: { text: "{}", message: "The file must hold one list" },
} as const;

const files = [settingsFile, keybindingsFile];

const faults = files.flatMap((file) => [
  {
    file,
    name: `[SET-24] ${file.name}.jsonc, not parsed`,
    damage: (path: string) => write(path, file.notParsed),
    fault: { kind: "NotParsed" as const, line: 3, message: "Comma expected" },
  },
  {
    file,
    name: `${file.name}.jsonc, wrong root`,
    damage: (path: string) => write(path, file.wrongRoot.text),
    fault: { kind: "NotParsed" as const, line: 1, message: file.wrongRoot.message },
  },
  {
    file,
    name: `[MA-1123] ${file.name}.jsonc, unreadable`,
    damage: putFolderInPlaceOf,
    fault: { kind: "NotReadable" as const },
  },
]);

describe("the read of one file with no store", () => {
  it.effect.each(files)("gives the values and the lines: $kind", (file) =>
    Effect.gen(function* () {
      const path = (yield* TestFiles)[file.name];
      yield* write(path, file.text);
      assert.deepStrictEqual(yield* readSettingsFile(path, file.root), {
        exists: true,
        ...file.read,
        fault: null,
      });
    }).pipe(Effect.provide(TestFiles.layer)),
  );

  it.effect.each(files)("gives no value and no fault for a file that does not exist: $kind", (file) =>
    Effect.gen(function* () {
      const path = (yield* TestFiles)[file.name];
      assert.deepStrictEqual(yield* readSettingsFile(path, file.root), {
        exists: false,
        ...file.empty,
        fault: null,
      });
    }).pipe(Effect.provide(TestFiles.layer)),
  );

  it.effect.each(faults)("gives the fault: $name", ({ file, damage, fault }) =>
    Effect.gen(function* () {
      const path = (yield* TestFiles)[file.name];
      yield* damage(path);
      assert.deepStrictEqual(yield* readSettingsFile(path, file.root), {
        exists: true,
        ...file.empty,
        fault,
      });
    }).pipe(Effect.provide(TestFiles.layer)),
  );

  it.effect("reads the target of a link, but not a device, which can give text with no end", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { settings, keybindings } = yield* TestFiles;
      yield* write(`${settings}.target`, settingsFile.text);
      yield* fs.symlink(`${settings}.target`, settings);
      yield* fs.symlink("/dev/null", keybindings);
      assert.strictEqual((yield* readSettingsFile(settings, "object")).fault, null);
      assert.deepStrictEqual((yield* readSettingsFile(keybindings, "list")).fault, { kind: "NotReadable" });
    }).pipe(Effect.provide(TestFiles.layer)),
  );
});

describe("the settings store", () => {
  it.effect("[SF-02] has settings.jsonc and keybindings.jsonc in the first item of snapshot", () =>
    Effect.gen(function* () {
      const paths = yield* TestFiles;
      yield* write(paths.settings, settingsFile.text);
      yield* write(paths.keybindings, keybindingsFile.text);
      const store = yield* startStore();
      const read = { exists: true, fault: null, watchFailed: false };
      assert.deepStrictEqual(yield* stateNow(store), {
        machine: { path: paths.settings, ...read, ...settingsFile.state },
        keybindings: { path: paths.keybindings, ...read, ...keybindingsFile.state },
        projects: {},
      });
      const { value, source } = yield* store.get(shortcut);
      assert.deepStrictEqual({ value, source }, { value: "mod+enter", source: "machine" });
    }).pipe(Effect.provide(TestFiles.layer)),
  );

  it.effect("[MA-1122] gives the defaults and no fault after a person deletes the files", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const paths = yield* TestFiles;
      yield* write(paths.settings, settingsFile.text);
      yield* write(paths.keybindings, keybindingsFile.text);
      const store = yield* startStore();
      yield* fs.remove(paths.settings);
      yield* fs.remove(paths.keybindings);
      yield* store.reload({ kind: "machine" });
      yield* store.reload({ kind: "keybindings" });
      const absent = { exists: false, fault: null, watchFailed: false };
      assert.deepStrictEqual(yield* stateNow(store), {
        machine: { path: paths.settings, ...absent, ...settingsFile.emptyState },
        keybindings: { path: paths.keybindings, ...absent, ...keybindingsFile.emptyState },
        projects: {},
      });
      const { value, source } = yield* store.get(shortcut);
      assert.deepStrictEqual({ value, source }, { value: "enter", source: "default" });
    }).pipe(Effect.provide(TestFiles.layer)),
  );

  it.effect.each(faults)("keeps the last values and problems: $name", ({ file, damage, fault }) =>
    Effect.gen(function* () {
      const path = (yield* TestFiles)[file.name];
      yield* write(path, file.text);
      const store = yield* startStore();
      const seen = yield* Deferred.make<void>();
      const items = yield* store.snapshot.pipe(
        Stream.tap(() => Deferred.succeed(seen, undefined)),
        Stream.take(2),
        Stream.runCollect,
        Effect.forkChild,
      );
      yield* Deferred.await(seen);
      yield* damage(path);
      yield* store.reload({ kind: file.kind });
      const read = { path, exists: true, ...file.state, watchFailed: false };
      assert.deepStrictEqual(
        (yield* Fiber.join(items)).map((state) => state[file.kind]),
        [
          { ...read, fault: null },
          { ...read, fault },
        ],
      );
    }).pipe(Effect.provide(TestFiles.layer)),
  );

  it.effect.each(files)("[SET-24] gives no value at a start with a file that does not parse: $kind", (file) =>
    Effect.gen(function* () {
      const path = (yield* TestFiles)[file.name];
      yield* write(path, file.notParsed);
      const state = yield* stateNow(yield* startStore());
      assert.deepStrictEqual(state[file.kind], {
        path,
        exists: true,
        ...file.emptyState,
        fault: { kind: "NotParsed", line: 3, message: "Comma expected" },
        watchFailed: false,
      });
    }).pipe(Effect.provide(TestFiles.layer)),
  );

  it.effect("gives the problems in the order of the file, each with the line of the key that applies", () =>
    Effect.gen(function* () {
      const { settings } = yield* TestFiles;
      yield* write(settings, lines("{", '  "twice": 1,', '  "other": 1, "7": 1,', '  "twice": 2', "}"));
      const { machine } = yield* stateNow(yield* startStore());
      assert.deepStrictEqual(machine.problems, [
        unknownKey("other", 3),
        unknownKey("7", 3),
        unknownKey("twice", 4),
      ]);
    }).pipe(Effect.provide(TestFiles.layer)),
  );

  it.effect("reads a file one time after the other, so a slow read does not put old values back", () =>
    Effect.gen(function* () {
      const text = yield* Ref.make('{ "test.shortcut": "enter" }');
      const isSlow = yield* Ref.make(false);
      const slowReadCanEnd = yield* Deferred.make<void>();
      const { settings } = yield* TestFiles;
      yield* write(settings, "{}");
      const info = yield* Ref.make(yield* (yield* FileSystem.FileSystem).stat(settings));
      const fs = FileSystem.makeNoop({
        stat: () => Ref.get(info),
        readFileString: () =>
          Effect.gen(function* () {
            const read = yield* Ref.get(text);
            if (yield* Ref.getAndSet(isSlow, false)) yield* Deferred.await(slowReadCanEnd);
            return read;
          }),
      });
      const store = yield* startStore().pipe(Effect.provideService(FileSystem.FileSystem, fs));
      yield* Ref.set(isSlow, true);
      const slow = yield* Effect.forkChild(store.reload({ kind: "machine" }), { startImmediately: true });
      yield* Ref.set(text, '{ "test.shortcut": "mod+enter" }');
      const next = yield* Effect.forkChild(store.reload({ kind: "machine" }), { startImmediately: true });
      yield* Deferred.succeed(slowReadCanEnd, undefined);
      yield* Fiber.joinAll([slow, next]);
      assert.strictEqual((yield* store.get(shortcut)).value, "mod+enter");
    }).pipe(Effect.provide(TestFiles.layer)),
  );
});
