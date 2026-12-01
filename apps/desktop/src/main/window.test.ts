import { Effect, Exit, Layer, Path } from "effect";
import { expect, it, vi } from "vitest";

import { type MainWindowDeps, showMainWindow } from "./window";
import { WindowPreferencesStore } from "./window-preferences";

it("does not show or create a window after quit starts", () => {
  const openWindows = vi.fn<MainWindowDeps["openWindows"]>(() => []);
  expect(
    Exit.isSuccess(
      Effect.runSyncExit(
        showMainWindow({
          shouldQuit: () => true,
          requestQuit: vi.fn<MainWindowDeps["requestQuit"]>(),
          openWindows,
        }).pipe(
          Effect.provide(
            Layer.merge(
              Path.layer,
              Layer.mock(WindowPreferencesStore)({ get: () => ({ closeToHide: false, profiling: false }) }),
            ),
          ),
        ),
      ),
    ),
  ).toBe(true);
  expect(openWindows).not.toHaveBeenCalled();
});
