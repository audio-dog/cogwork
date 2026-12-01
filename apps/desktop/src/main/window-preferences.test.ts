import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import { Effect, FileSystem, Path } from "effect";

import { layer as windowPreferencesLayer, WindowPreferencesStore } from "./window-preferences";

const storeAt = (file: string) =>
  Effect.service(WindowPreferencesStore).pipe(Effect.provide(windowPreferencesLayer(file)));

layer(NodeServices.layer)("window preferences", (it) => {
  it.effect("keeps continuous profiling off until explicitly enabled", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-preferences-" });
      const file = path.join(directory, "preferences.json");
      const store = yield* storeAt(file);

      assert.deepStrictEqual(store.get(), { closeToHide: true, profiling: false });
      assert.deepStrictEqual(yield* store.set({ closeToHide: true, profiling: true }), {
        closeToHide: true,
        profiling: true,
      });
      const reloaded = yield* storeAt(file);
      assert.deepStrictEqual(reloaded.get(), { closeToHide: true, profiling: true });
    }),
  );
});
