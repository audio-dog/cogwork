import { EventEmitter } from "node:events";

import { assert, beforeEach, describe, it, vi } from "@effect/vitest";
import { Effect } from "effect";

import {
  createDesktopNotifications,
  type DesktopNotificationHandle,
  notificationIdFromActivation,
} from "./desktop-notifications";

type NotificationDeps = Parameters<typeof createDesktopNotifications>[0];

class FakeNotification extends EventEmitter implements DesktopNotificationHandle {
  readonly close = vi.fn<DesktopNotificationHandle["close"]>();
  readonly show = vi.fn<DesktopNotificationHandle["show"]>();

  constructor(
    readonly id: string,
    readonly title: string,
    readonly body: string,
  ) {
    super();
  }
}

const request = (id: string, focus = id) => ({
  id,
  focus,
  title: `${id} needs you`,
  body: "Review the parked item",
});

const setup = (history: readonly FakeNotification[] = [], launchIdentifier: string | null = null) => {
  const created: FakeNotification[] = [];
  const navigated: string[] = [];
  const statuses: string[] = [];
  const deps = {
    create: (options: { readonly id: string; readonly title: string; readonly body: string }) => {
      const notification = new FakeNotification(options.id, options.title, options.body);
      created.push(notification);
      return notification;
    },
    getHistory: vi.fn<NotificationDeps["getHistory"]>(() => Promise.resolve(history)),
    isSupported: vi.fn<NotificationDeps["isSupported"]>(() => true),
    remove: vi.fn<NotificationDeps["remove"]>(),
    registerActivation: vi.fn<NotificationDeps["registerActivation"]>(),
    showWindow: vi.fn<NotificationDeps["showWindow"]>(),
    navigate: (id: string) => navigated.push(id),
    publishStatus: (status: { readonly _tag: string }) => statuses.push(status._tag),
    logFailure: vi.fn<NotificationDeps["logFailure"]>(),
    openSettings: vi.fn<NotificationDeps["openSettings"]>(() => Promise.resolve(true)),
    launchIdentifier,
  };
  return Effect.map(createDesktopNotifications(deps), (service) => ({
    service,
    deps,
    created,
    navigated,
    statuses,
  }));
};

describe("desktop notifications", () => {
  beforeEach(() => vi.clearAllMocks());

  it.effect("does not touch Electron Notification before notifications are enabled", () =>
    Effect.gen(function* () {
      const { service, deps, created } = yield* setup();

      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      assert.isEmpty(deps.isSupported.mock.calls);
      assert.isEmpty(deps.getHistory.mock.calls);
      assert.deepStrictEqual(created, []);
    }),
  );

  it("recovers the notification id from Windows activation arguments", () => {
    assert.strictEqual(notificationIdFromActivation("type=click&tag=issue%3Aacme%3A818"), "issue:acme:818");
    assert.strictEqual(notificationIdFromActivation("issue:acme:818"), "issue:acme:818");
  });

  it.effect("restores history and creates one live notification for each new park", () =>
    Effect.gen(function* () {
      const restored = new FakeNotification("issue:acme:817", "Existing", "Already delivered");
      const { service, deps, created } = yield* setup([restored]);

      yield* Effect.promise(() => service.enable());
      yield* Effect.promise(() => service.sync([request("issue:acme:817"), request("issue:acme:818")]));
      yield* Effect.promise(() => service.sync([request("issue:acme:817"), request("issue:acme:818")]));

      assert.lengthOf(deps.getHistory.mock.calls, 1);
      assert.deepStrictEqual(
        created.map(({ id }) => id),
        ["issue:acme:818"],
      );
      assert.lengthOf(created[0]?.show.mock.calls ?? [], 1);
    }),
  );

  it.effect("closes a delivered notification when its park leaves the read model", () =>
    Effect.gen(function* () {
      const { service, created } = yield* setup();
      yield* Effect.promise(() => service.enable());
      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      yield* Effect.promise(() => service.sync([]));

      assert.lengthOf(created[0]?.close.mock.calls ?? [], 1);
      assert.strictEqual(created[0]?.listenerCount("click"), 0);
    }),
  );

  it.effect("deduplicates notification ids before creating native handles", () =>
    Effect.gen(function* () {
      const { service, created } = yield* setup();
      yield* Effect.promise(() => service.enable());

      yield* Effect.promise(() => service.sync([request("issue:acme:818"), request("issue:acme:818")]));

      assert.lengthOf(created, 1);
    }),
  );

  it.effect("shows the window and routes clicks only after the read model confirms the item", () =>
    Effect.gen(function* () {
      const { service, deps, created, navigated } = yield* setup();
      yield* Effect.promise(() => service.enable());
      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      created[0]?.emit("click", {});

      assert.lengthOf(deps.showWindow.mock.calls, 1);
      assert.deepStrictEqual(navigated, ["issue:acme:818"]);
    }),
  );

  it.effect.each([
    ["cogwork://attention?focus=issue%3Aacme%3A818", ["issue:acme:818"]],
    ["cogwork://attention?focus=issue%3Aacme%3A999", []],
    ["cogwork://settings?focus=issue%3Aacme%3A818", []],
    ["cogwork://attention?focus=", []],
    ["cogwork://attention?focus=issue%3Aacme%3A818&extra=true", []],
  ] as const)("accepts only a known attention URL: %s", ([url, expected]) =>
    Effect.gen(function* () {
      const { service, deps, navigated } = yield* setup();
      yield* Effect.promise(() => service.enable());

      service.openUrl(url);
      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      assert.lengthOf(deps.showWindow.mock.calls, 1);
      assert.deepStrictEqual(navigated, [...expected]);
    }),
  );

  it.effect("uses the ready launch notification after the read model confirms it", () =>
    Effect.gen(function* () {
      const { service, navigated } = yield* setup([], "issue:acme:818");

      yield* Effect.promise(() => service.enable());
      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      assert.deepStrictEqual(navigated, ["issue:acme:818"]);
    }),
  );

  it.effect("keeps valid launch input when a later candidate is unknown", () =>
    Effect.gen(function* () {
      const { service, navigated } = yield* setup();
      yield* Effect.promise(() => service.enable());
      service.openUrl("cogwork://attention?focus=issue%3Aacme%3A818");
      service.openUrl("cogwork://attention?focus=issue%3Aacme%3A999");

      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      assert.deepStrictEqual(navigated, ["issue:acme:818"]);
    }),
  );

  it.effect("routes known items when OS notification delivery is unsupported", () =>
    Effect.gen(function* () {
      const { service, deps, navigated } = yield* setup();
      deps.isSupported.mockReturnValue(false);
      service.openUrl("cogwork://attention?focus=issue%3Aacme%3A818");
      yield* Effect.promise(() => service.enable());

      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      assert.deepStrictEqual(navigated, ["issue:acme:818"]);
    }),
  );

  it.effect("logs and publishes a failed status without removing the park", () =>
    Effect.gen(function* () {
      const { service, deps, created, statuses } = yield* setup();
      yield* Effect.promise(() => service.enable());
      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      created[0]?.emit("failed", {}, "Notifications are not allowed");
      yield* Effect.promise(() => service.sync([request("issue:acme:818")]));

      assert.deepInclude(deps.logFailure.mock.calls, ["Notifications are not allowed"]);
      assert.strictEqual(statuses.at(-1), "failed");
      assert.lengthOf(created, 1);
    }),
  );
});
