import { assert, it, vi } from "@effect/vitest";
import { Effect, Layer, Path } from "effect";

import { type MainWindowDeps, showMainWindow } from "./window";
import { WindowPreferencesStore } from "./window-preferences";

const windowLayer = Layer.merge(
  Path.layer,
  Layer.mock(WindowPreferencesStore)({ get: () => ({ closeToHide: false, profiling: false }) }),
);

it.effect("does not show or create a window after quit starts", () =>
  Effect.gen(function* () {
    const openWindows = vi.fn<MainWindowDeps["openWindows"]>(() => []);
    yield* showMainWindow({
      shouldQuit: () => true,
      requestQuit: vi.fn<MainWindowDeps["requestQuit"]>(),
      openWindows,
    });
    assert.isEmpty(openWindows.mock.calls);
  }).pipe(Effect.provide(windowLayer)),
);
