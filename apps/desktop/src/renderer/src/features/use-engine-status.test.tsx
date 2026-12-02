// @vitest-environment happy-dom

import { RegistryContext } from "@effect/atom-react";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { createRoot } from "react-dom/client";

import type { CogworkBridge, EngineStatus } from "../../../shared/ipc";
import { settle } from "../testing/settle";
import { useEngineStatus } from "./use-engine-status";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

function EngineProbe() {
  const { status, restart } = useEngineStatus();
  return (
    <button type="button" onClick={() => restart()}>
      {status}
    </button>
  );
}

describe("useEngineStatus", () => {
  it.effect("keeps the last status while the engine restarts", () =>
    Effect.gen(function* () {
      const listeners = new Set<(status: EngineStatus) => void>();
      const stopped = Promise.withResolvers<EngineStatus>();
      const started = Promise.withResolvers<EngineStatus>();
      const bridge = {
        getEngineStatus: () => Promise.resolve("running"),
        onEngineStatus: (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        setEngineEnabled: (enabled) => (enabled ? started.promise : stopped.promise),
      } satisfies Partial<CogworkBridge>;
      Reflect.set(window, "cogwork", bridge);
      const report = (status: EngineStatus) =>
        listeners.forEach((listener) => {
          listener(status);
        });
      const container = document.createElement("div");
      const root = createRoot(container);
      yield* settle(() =>
        root.render(
          <RegistryContext value={AtomRegistry.make()}>
            <EngineProbe />
          </RegistryContext>,
        ),
      );

      yield* settle(() => container.querySelector("button")?.click());
      yield* settle(() => report("stopped"));
      assert.strictEqual(container.textContent, "running");

      yield* settle(() => stopped.resolve("stopped"));
      yield* settle(() => started.resolve("starting"));
      assert.strictEqual(container.textContent, "starting");
      yield* settle(() => root.unmount());
    }),
  );
});
