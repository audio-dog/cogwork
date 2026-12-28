import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { WelcomePageOptions } from "./abilities/welcome-page.mjs";
import { acquireAbilityFolder } from "./acquire-ability-folder.ts";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { exists, processesLeft, removeFolder } from "./start-cogwork-probe.mjs";
import type { CogworkOptions } from "./start-cogwork.mjs";
import { readActs, recordAct, recordActAndReject, writeWelcomePageFolder } from "./welcome-page-probe.mjs";

const acquire = (options: CogworkOptions & WelcomePageOptions) => acquireCogwork(options);

const writeFolder = (finish: typeof recordAct) => Effect.promise(() => writeWelcomePageFolder(finish));

const acquireFolder = (finish: typeof recordAct) =>
  Effect.acquireRelease(writeFolder(finish), (folder) => Effect.promise(() => removeFolder(folder)));

const actsOf = (folder: string) => Effect.promise(() => readActs(folder));

const errorOfStart = (options: CogworkOptions) =>
  acquireCogwork(options).pipe(
    Effect.scoped,
    Effect.as({ message: "The app started." }),
    Effect.catchDefect(Effect.succeed),
  );

describe("the Welcome page of an instance", () => {
  it.live("[AS-2362] is finished one time, before the test gets `cogwork`, and not after a restart", () =>
    Effect.gen(function* () {
      const abilityFolder = yield* acquireFolder(recordAct);
      const cogwork = yield* acquire({ abilityFolder });
      const acts = yield* actsOf(abilityFolder);
      assert.lengthOf(acts, 1);
      assert.deepInclude(acts[0], {
        title: "cogwork",
        projects: 0,
        instanceFolder: cogwork.instanceFolder,
      });

      yield* Effect.promise(() => cogwork.restart());
      assert.lengthOf(yield* actsOf(abilityFolder), 1);
    }),
  );

  it.live('[AS-2362] stays with `welcomePage: "shown"`', () =>
    Effect.gen(function* () {
      const abilityFolder = yield* acquireFolder(recordAct);
      yield* acquire({ abilityFolder, welcomePage: "shown" });
      assert.deepStrictEqual(yield* actsOf(abilityFolder), []);
    }),
  );

  it.live("[AS-2362] stops the start when the function rejects, and leaves no folder and no process", () =>
    Effect.gen(function* () {
      const abilityFolder = yield* acquireFolder(recordActAndReject);
      assert.propertyVal(yield* errorOfStart({ abilityFolder }), "message", "The act of the test failed.");
      const [act] = yield* actsOf(abilityFolder);
      assert.isDefined(act);
      assert.isAbove(act.processes.length, 1);
      assert.isFalse(yield* Effect.promise(() => exists(act.instanceFolder)));
      assert.deepStrictEqual(yield* Effect.promise(() => processesLeft(act.processes)), []);
    }),
  );

  it.live("[AS-2362] stops the start for a different value of the option, before the app starts", () =>
    Effect.gen(function* () {
      const abilityFolder = yield* acquireAbilityFolder(["probe.mjs"]);
      const wrong = { abilityFolder, welcomePage: "hidden" };
      assert.propertyVal(
        yield* errorOfStart(wrong),
        "message",
        'The option `welcomePage` takes "finished" or "shown". It got "hidden".',
      );
      assert.isFalse(yield* Effect.promise(() => exists(`${abilityFolder}/events.jsonl`)));
    }),
  );
});
