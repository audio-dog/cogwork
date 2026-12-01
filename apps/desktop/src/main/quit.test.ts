import { assert, it } from "@effect/vitest";
import { Effect } from "effect";
import type { App, Event } from "electron";
import { beforeEach, vi } from "vitest";

const electron = vi.hoisted(() => {
  const callbacks: { willQuit?: (event: Event) => void } = {};
  const app = {
    on: vi.fn<(event: "will-quit", handler: (event: Event) => void) => void>((_event, handler) => {
      callbacks.willQuit = handler;
    }),
    quit: vi.fn<App["quit"]>(),
  };
  return { app, callbacks };
});

vi.mock("electron", () => ({ app: electron.app }));

import { app } from "electron";

import { installShutdownBeforeQuit } from "./quit";

const makeApp = () => {
  const requestQuit = () => {
    const preventDefault = vi.fn<Event["preventDefault"]>();
    const handler = electron.callbacks.willQuit;
    if (!handler) throw new Error("Quit handler was not installed");
    handler({ preventDefault, defaultPrevented: false });
    return { preventDefault };
  };
  return { app, requestQuit };
};

beforeEach(() => {
  electron.callbacks.willQuit = undefined;
  electron.app.on.mockClear();
  electron.app.quit.mockClear();
});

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
    assert.isEmpty(electron.app.quit.mock.calls);

    shutdown.resolve();
    yield* Effect.promise(() => shutdown.promise);
    yield* Effect.yieldNow;

    assert.lengthOf(electron.app.quit.mock.calls, 1);

    const resumed = requestQuit();
    assert.isEmpty(resumed.preventDefault.mock.calls);
    assert.lengthOf(dispose.mock.calls, 1);
    assert.lengthOf(electron.app.quit.mock.calls, 1);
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

    assert.lengthOf(electron.app.quit.mock.calls, 1);
  }),
);
