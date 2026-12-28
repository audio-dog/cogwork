import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { EnvironmentOptions } from "./abilities/environment.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { daemonEnvironment } from "./daemon-environment.mjs";
import { readInstanceFolders } from "./environment-probe.mjs";
import { readText } from "./files-and-git-probe.mjs";
import { rejectionOf } from "./rejection-of.ts";
import { exists } from "./start-cogwork-probe.mjs";
import type { Cogwork, CogworkOptions } from "./start-cogwork.mjs";

const acquire = (options: CogworkOptions & EnvironmentOptions) => acquireCogwork(options);

const readDaemon = Effect.fn("readDaemon")(function* ({ dataFolder, send }: Cogwork) {
  yield* Effect.promise(() => send("GetStatus"));
  return yield* Effect.promise(() => daemonEnvironment(dataFolder));
});

const refusedStarts = [
  {
    option: "env",
    value: { HOME: "/tmp" },
    message: "The option `env` cannot have the variable HOME. The fixture sets it.",
  },
  {
    option: "env",
    value: { SHELL: "/bin/zsh", TZ: "Asia/Tokyo" },
    message: "The option `env` cannot have the variable TZ. The fixture sets it.",
  },
  {
    option: "dataFolder",
    value: "elsewhere",
    message: 'The option `dataFolder` is "home" or absent. It got "elsewhere".',
  },
];

describe("the environment of an instance", () => {
  it.live("[AS-2334] gives the daemon the variables of `env` and the variables of the fixture", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquire({
        env: { SHELL: "/bin/zsh", COGWORK_TERMINAL_SHELL: "/bin/sh" },
      });
      const environment = yield* readDaemon(cogwork);
      assert.propertyVal(environment, "SHELL", "/bin/zsh");
      assert.propertyVal(environment, "COGWORK_TERMINAL_SHELL", "/bin/sh");
      assert.propertyVal(environment, "HOME", cogwork.homeFolder);
      assert.strictEqual(environment.PATH?.split(":").at(0), `${cogwork.instanceFolder}/bin`);
    }),
  );

  it.live("[AS-2334] has no `SHELL` and the Data folder `data` with no option, until the app ends", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquire({});
      const { dataFolder, instanceFolder, quit } = cogwork;
      assert.notProperty(yield* readDaemon(cogwork), "SHELL");
      assert.strictEqual(dataFolder, `${instanceFolder}/data`);
      yield* Effect.promise(quit);
      assert.propertyVal(
        yield* rejectionOf(() => daemonEnvironment(dataFolder)),
        "message",
        `No daemon runs on the Data folder ${dataFolder}.`,
      );
    }),
  );

  it.live("[AS-2334] puts the Data folder in the home folder", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquire({
        dataFolder: "home",
        dataFiles: { "settings.jsonc": "{" },
      });
      const { dataFolder, homeFolder, window } = cogwork;
      assert.strictEqual(dataFolder, `${homeFolder}/.cogwork`);
      assert.propertyVal(yield* readDaemon(cogwork), "COGWORK_HOME", dataFolder);
      assert.strictEqual(yield* Effect.promise(() => readText(`${dataFolder}/settings.jsonc`)), "{");
      assert.isTrue(yield* Effect.promise(() => exists(`${dataFolder}/control.db`)));
      assert.strictEqual(yield* Effect.promise(() => window.title()), "cogwork");
    }),
  );

  it.live.each(refusedStarts)(
    "[AS-2334] does not start with a wrong option, and leaves no folder: $message",
    ({ option, value, message }) =>
      Effect.gen(function* () {
        const before = yield* Effect.promise(readInstanceFolders);
        const defect = yield* acquireCogwork({ live: undefined, [option]: value }).pipe(
          Effect.scoped,
          Effect.as({ message: "The app started." }),
          Effect.catchDefect(Effect.succeed),
        );
        assert.propertyVal(defect, "message", message);
        const after = yield* Effect.promise(readInstanceFolders);
        assert.deepStrictEqual(
          after.filter((name) => !before.includes(name)),
          [],
        );
      }),
  );
});
