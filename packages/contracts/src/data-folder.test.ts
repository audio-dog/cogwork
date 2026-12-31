import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";

import { type DataFolder, resolveDataFolder } from "./data-folder";

const homeDirectory = "/Users/person";

const resolveWith = (env: Record<string, string>) =>
  resolveDataFolder(homeDirectory).pipe(
    Effect.provide(Layer.merge(Path.layer, ConfigProvider.layer(ConfigProvider.fromEnv({ env })))),
  );

const locations = ({ cache, ...records }: DataFolder) => [...Object.values(records), ...Object.values(cache)];

describe("resolveDataFolder", () => {
  it.effect("puts the records in ~/.cogwork and the data that is safe to delete in its cache folder", () =>
    Effect.gen(function* () {
      const folder = yield* resolveWith({});

      assert.deepStrictEqual(folder, {
        root: "/Users/person/.cogwork",
        socket: "/Users/person/.cogwork/cogwork.sock",
        controlStore: "/Users/person/.cogwork/control.db",
        credentials: "/Users/person/.cogwork/credentials.json",
        desktop: "/Users/person/.cogwork/desktop",
        settings: "/Users/person/.cogwork/settings.jsonc",
        keybindings: "/Users/person/.cogwork/keybindings.jsonc",
        projects: "/Users/person/.cogwork/projects",
        cache: {
          controlStoreBackups: "/Users/person/.cogwork/cache/backups",
          crashDumps: "/Users/person/.cogwork/cache/crash-dumps",
          desktopLog: "/Users/person/.cogwork/cache/logs/main.log",
          desktopSession: "/Users/person/.cogwork/cache/desktop",
          diagnostics: "/Users/person/.cogwork/cache/diagnostics",
          performanceEvidence: "/Users/person/.cogwork/cache/perf",
          runPlans: "/Users/person/.cogwork/cache/run-plans",
          schemas: "/Users/person/.cogwork/cache/schemas",
          settings: "/Users/person/.cogwork/cache/settings",
          telemetryStore: "/Users/person/.cogwork/cache/telemetry.db",
        },
      });
    }),
  );

  it.effect("moves every location into the configured folder", () =>
    Effect.gen(function* () {
      const folder = yield* resolveWith({ COGWORK_HOME: "/tmp/cogwork-second/" });

      assert.strictEqual(folder.root, "/tmp/cogwork-second");
      for (const location of locations(folder)) {
        assert.isTrue(location.startsWith("/tmp/cogwork-second"), location);
      }
    }),
  );

  it.effect.each([
    ["a relative path", "cogwork-second"],
    ["an unexpanded home path", "~/cogwork-second"],
  ])("rejects %s instead of using ~/.cogwork", ([, value]) =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(resolveWith({ COGWORK_HOME: value }));

      assert.strictEqual(error._tag, "DataFolderError");
      assert.include(error.message, "absolute path");
    }),
  );

  it.effect("rejects a folder whose socket path the operating system would truncate", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(resolveWith({ COGWORK_HOME: `/tmp/${"a".repeat(90)}` }));

      assert.strictEqual(error._tag, "DataFolderError");
      assert.include(error.message, "the limit is 103");
    }),
  );
});
