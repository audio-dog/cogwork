import { Context, Effect, FileSystem, Layer, Path, Schema, Semaphore } from "effect";
import { app } from "electron";

import type { WindowPreferences } from "../shared/ipc";

const defaults: WindowPreferences = { closeToHide: true, profiling: false };

export interface WindowPreferencesStoreService {
  readonly get: () => WindowPreferences;
  readonly set: (preferences: Partial<WindowPreferences>) => Effect.Effect<WindowPreferences>;
}

export class WindowPreferencesStore extends Context.Service<
  WindowPreferencesStore,
  WindowPreferencesStoreService
>()("@cogwork/desktop/main/window-preferences/WindowPreferencesStore") {}

const booleanProperty = (value: unknown, key: keyof WindowPreferences, fallback: boolean) => {
  if (typeof value !== "object" || value === null) return fallback;
  if (!(key in value)) return fallback;
  const property = Reflect.get(value, key);
  return typeof property === "boolean" ? property : fallback;
};

const normalizePreferences = (value: unknown, fallback = defaults): WindowPreferences => ({
  closeToHide: booleanProperty(value, "closeToHide", fallback.closeToHide),
  profiling: booleanProperty(value, "profiling", fallback.profiling),
});

const StoredPreferences = Schema.fromJsonString(Schema.Unknown);
const decodeStored = Schema.decodeEffect(StoredPreferences);
const encodeStored = Schema.encodeEffect(StoredPreferences);

export const make = Effect.fn("WindowPreferencesStore.make")(function* (file?: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const storeFile = file ?? path.join(app.getPath("userData"), "window-preferences.json");
  const stored = yield* fs.readFileString(storeFile).pipe(
    Effect.flatMap(decodeStored),
    Effect.map((value) => normalizePreferences(value)),
    Effect.orElseSucceed(() => defaults),
  );
  const cache = { current: stored };
  const writes = yield* Semaphore.make(1);

  const persistCurrent = writes.withPermits(1)(
    fs.makeDirectory(path.dirname(storeFile), { recursive: true }).pipe(
      Effect.andThen(Effect.suspend(() => encodeStored(cache.current))),
      Effect.flatMap((json) => fs.writeFileString(storeFile, json)),
      Effect.catch((error) => Effect.logWarning("Failed to persist window preferences", { error })),
    ),
  );

  return WindowPreferencesStore.of({
    get: () => cache.current,
    set: (preferences) =>
      Effect.sync(() => {
        cache.current = normalizePreferences(preferences, cache.current);
        return cache.current;
      }).pipe(Effect.tap(() => persistCurrent)),
  });
});

export const layer = Layer.effect(WindowPreferencesStore, make());
