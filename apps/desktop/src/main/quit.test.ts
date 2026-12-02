import { assert, it } from "@effect/vitest";
import { Effect } from "effect";
import type { Event } from "electron";
import { vi } from "vitest";

import { installShutdownBeforeQuit, type QuitApp } from "./quit";

const makeApp = () => {
  const listeners: Array<(event: Event) => void> = [];
  const app = {
    on: (_event: "will-quit", listener: (event: Event) => void) => {
      listeners.push(listener);
    },
    quit: vi.fn<QuitApp["quit"]>(),
  } satisfies QuitApp;
  const requestQuit = () => {
    const preventDefault = vi.fn<Event["preventDefault"]>();
    listeners.forEach((listener) => listener({ preventDefault, defaultPrevented: false }));
    return { preventDefault };
  };
  return { app, requestQuit };
};

it.effect("waits for one shutdown before permitting quit", () =>
  Effect.gen(function* () {
    const shutdown = Promise.withResolvers<void>();
    const dispose = vi.fn<() => Promise<void>>(() => shutdown.promise);
    const { app, requestQuit } = makeApp();
    installShutdownBeforeQuit(app, dispose);

    const first = requestQuit();
    const repeated = requestQuit();

    assert.lengthOf(first.preventDefault.mock.calls, 1);
    assert.lengthOf(repeated.preventDefault.mock.calls, 1);
    assert.lengthOf(dispose.mock.calls, 1);
    assert.isEmpty(app.quit.mock.calls);

    shutdown.resolve();
    yield* Effect.promise(() => shutdown.promise);
    yield* Effect.yieldNow;

    assert.lengthOf(app.quit.mock.calls, 1);

    const resumed = requestQuit();
    assert.isEmpty(resumed.preventDefault.mock.calls);
    assert.lengthOf(dispose.mock.calls, 1);
    assert.lengthOf(app.quit.mock.calls, 1);
  }),
);

it.effect("resumes quit when shutdown fails", () =>
  Effect.gen(function* () {
    const dispose = vi.fn<() => Promise<void>>(() => Promise.reject(new Error("shutdown failed")));
    const { app, requestQuit } = makeApp();
    installShutdownBeforeQuit(app, dispose);

    const event = requestQuit();

    assert.lengthOf(event.preventDefault.mock.calls, 1);
    assert.lengthOf(dispose.mock.calls, 1);

    yield* Effect.yieldNow;

    assert.lengthOf(app.quit.mock.calls, 1);
  }),
);
