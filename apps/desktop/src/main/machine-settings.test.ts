import { defineSetting } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import {
  Context,
  Data,
  Effect,
  FileSystem,
  Layer,
  Logger,
  Option,
  Path,
  PlatformError,
  Queue,
  Schema,
  Stream,
} from "effect";
import { TestClock } from "effect/testing";

import { layer as machineSettingsLayer, MachineSettings } from "./machine-settings";

const switchSetting = (key: string, defaultValue: boolean) =>
  defineSetting({
    key,
    schema: Schema.Boolean,
    default: defaultValue,
    scopes: ["SettingsProfile"],
    title: key,
    description: "An example.",
    control: { kind: "switch" },
  });

const definitions = [switchSetting("test.hide", true), switchSetting("test.profile", false)];

const profileOn = '{ "test.profile": true }';
const notParsed = '{ "test.profile": false "test.hide": false }';

class TestFolder extends Context.Service<
  TestFolder,
  {
    readonly root: string;
    readonly settings: string;
    readonly cache: { readonly settings: string };
    readonly watchEvents: Queue.Queue<FileSystem.WatchEvent>;
    readonly finishedReads: Queue.Queue<string>;
  }
>()("@cogwork/desktop/main/machine-settings.test/TestFolder") {
  static readonly layer = Layer.effect(
    TestFolder,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-machine-settings-" });
      const cache = { settings: path.join(root, "cache", "settings") };
      yield* fs.makeDirectory(cache.settings, { recursive: true });
      return {
        root,
        settings: path.join(root, "settings.jsonc"),
        cache,
        watchEvents: yield* Queue.unbounded<FileSystem.WatchEvent>(),
        finishedReads: yield* Queue.unbounded<string>(),
      };
    }),
  ).pipe(Layer.provideMerge(NodeServices.layer));
}

class LogMessages extends Context.Service<LogMessages, Array<unknown>>()(
  "@cogwork/desktop/main/machine-settings.test/LogMessages",
) {
  static readonly layer = Logger.layer([
    Effect.map(LogMessages, (messages) => Logger.make(({ message }) => messages.push(message))),
  ]).pipe(Layer.provideMerge(Layer.sync(LogMessages, () => [])));
}

const writeSettings = Effect.fn("test.writeSettings")(function* (text: string) {
  const fs = yield* FileSystem.FileSystem;
  yield* fs.writeFileString((yield* TestFolder).settings, text);
});

const writeCopy = Effect.fn("test.writeCopy")(function* (text: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.writeFileString(path.join((yield* TestFolder).cache.settings, "machine.json"), text);
});

type Watch = (
  events: Queue.Dequeue<FileSystem.WatchEvent>,
  onReady: () => void,
) => Stream.Stream<FileSystem.WatchEvent, PlatformError.PlatformError>;

const watchOfEvents: Watch = (events, onReady) =>
  Stream.onStart(Stream.fromQueue(events), Effect.sync(onReady));

const watchBackend = ({ root, watchEvents }: TestFolder["Service"], watch: Watch) =>
  FileSystem.WatchBackend.of({
    register: (watched, _info, options) =>
      watched === root ? Option.some(watch(watchEvents, options?.onReady ?? (() => {}))) : Option.none(),
  });

const start = Effect.fn("test.start")(function* (watch = watchOfEvents) {
  const fs = yield* FileSystem.FileSystem;
  const folder = yield* TestFolder;
  const readFileString = (file: string) =>
    Effect.ensuring(fs.readFileString(file), Queue.offer(folder.finishedReads, file));
  const context = yield* Layer.build(machineSettingsLayer(folder, definitions)).pipe(
    Effect.provideService(FileSystem.FileSystem, { ...fs, readFileString }),
    Effect.provideService(FileSystem.WatchBackend, watchBackend(folder, watch)),
  );
  yield* Queue.clear(folder.finishedReads);
  return Context.get(context, MachineSettings);
});

const { Update } = Data.taggedEnum<FileSystem.WatchEvent>();

const readWithinOneSecond = Effect.fn("test.readWithinOneSecond")(function* () {
  const { finishedReads } = yield* TestFolder;
  const read = yield* Queue.take(finishedReads).pipe(Effect.timeoutOption("1 second"), TestClock.withLive);
  assert.isTrue(Option.isSome(read), "The reader did not read the file");
});

const readAfterEvent = Effect.fn("test.readAfterEvent")(function* () {
  const { watchEvents } = yield* TestFolder;
  yield* Queue.offer(watchEvents, Update({ path: "settings.jsonc" }));
  yield* TestClock.adjust("100 millis");
  yield* readWithinOneSecond();
});

// The reader takes the values of one read before it starts the next read, so the second read shows that it has them.
const changeSettings = Effect.fn("test.changeSettings")(function* (text: string) {
  yield* writeSettings(text);
  yield* readAfterEvent();
  yield* readAfterEvent();
});

const starts = [
  {
    name: "the value of the file, also with a comment in it",
    text: '{\n  // Off for now\n  "test.hide": false,\n}',
    hide: false,
  },
  { name: "the default when the file does not have the key", text: "{}", hide: true },
  { name: "the default when the file has only a comment", text: "// Nothing yet", hide: true },
  { name: "the default when the parser has no stack left", text: "[".repeat(100_000), hide: true },
];

const failedWatch = Stream.fail(PlatformError.badArgument({ module: "FileSystem", method: "watch" }));

describe("the reader of the machine settings", () => {
  it.effect.each(starts)("gives $name", ({ text, hide }) =>
    Effect.gen(function* () {
      yield* writeSettings(text);
      const settings = yield* start();
      assert.strictEqual(settings.get("test.hide", !hide), hide);
    }).pipe(Effect.provide(TestFolder.layer)),
  );

  it.effect("gives the default when the file does not exist, also with a copy of old values", () =>
    Effect.gen(function* () {
      yield* writeCopy(profileOn);
      const settings = yield* start();
      assert.isFalse(settings.get("test.profile", true));
    }).pipe(Effect.provide(TestFolder.layer)),
  );

  it.effect("gives the fallback for a key with no definition, also when the file has the key", () =>
    Effect.gen(function* () {
      yield* writeSettings('{ "test.other": false }');
      const settings = yield* start();
      assert.isTrue(settings.get("test.other", true));
    }).pipe(Effect.provide(TestFolder.layer)),
  );

  it.effect.each([notParsed, "[]", "null"])(
    "[SET-24, MA-1138] keeps the last good value after a change to %s",
    (text) =>
      Effect.gen(function* () {
        yield* writeSettings(profileOn);
        const settings = yield* start();
        yield* changeSettings(text);
        assert.isTrue(settings.get("test.profile", false));
      }).pipe(Effect.provide(TestFolder.layer)),
  );

  it.effect("[SET-24] starts with the copy of the daemon when the file does not parse", () =>
    Effect.gen(function* () {
      yield* writeSettings(notParsed);
      yield* writeCopy(profileOn);
      const settings = yield* start();
      assert.isTrue(settings.get("test.profile", false));
    }).pipe(Effect.provide(TestFolder.layer)),
  );

  it.effect("[SET-24] starts with the defaults when the file does not parse and there is no copy", () =>
    Effect.gen(function* () {
      yield* writeSettings(notParsed);
      const settings = yield* start();
      assert.isTrue(settings.get("test.hide", false));
    }).pipe(Effect.provide(TestFolder.layer)),
  );

  it.effect("gives the new value after a change of the file", () =>
    Effect.gen(function* () {
      const settings = yield* start();
      yield* changeSettings(profileOn);
      assert.isTrue(settings.get("test.profile", false));
    }).pipe(Effect.provide(TestFolder.layer)),
  );

  it.effect("reads the file 100 ms after its change, also when the daemon writes to a different file", () =>
    Effect.gen(function* () {
      const { watchEvents } = yield* TestFolder;
      yield* start();
      yield* Queue.offer(watchEvents, Update({ path: "settings.jsonc" }));
      yield* TestClock.adjust("60 millis");
      yield* Queue.offer(watchEvents, Update({ path: "control.db" }));
      yield* TestClock.adjust("40 millis");
      yield* readWithinOneSecond();
    }).pipe(Effect.provide(TestFolder.layer)),
  );

  it.effect("starts with the values of the file and a warning when the watch fails", () =>
    Effect.gen(function* () {
      yield* writeSettings(profileOn);
      const settings = yield* start(() => failedWatch).pipe(
        Effect.timeoutOption("1 second"),
        TestClock.withLive,
      );
      const profile = Option.map(settings, ({ get }) => get("test.profile", false));
      assert.deepStrictEqual(profile, Option.some(true));
      assert.include(String(yield* LogMessages), "Cogwork cannot watch the Settings file");
    }).pipe(Effect.provide([TestFolder.layer, LogMessages.layer])),
  );

  it.effect(
    "[SET-24] changes gives the value now and each different value, and nothing for another read",
    () =>
      Effect.gen(function* () {
        const settings = yield* start();
        const values = yield* Queue.unbounded<boolean>();
        yield* settings.changes("test.profile", true).pipe(
          Stream.runForEach((value) => Queue.offer(values, value)),
          Effect.forkChild,
        );
        assert.isFalse(yield* Queue.take(values));

        yield* changeSettings(profileOn);
        assert.isTrue(yield* Queue.take(values));

        yield* changeSettings('{ "test.profile": true, "test.hide": false }');
        yield* changeSettings(notParsed);
        assert.deepStrictEqual(yield* Queue.clear(values), []);
      }).pipe(Effect.provide(TestFolder.layer)),
  );
});
