import { assert, describe, it } from "@effect/vitest";
import type { ElectronApplication } from "@playwright/test";
import { Effect, Schedule } from "effect";

import type { OpenLinkVerbs } from "./abilities/open-link.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { hideWindow, recordLinkEvents, windowShows } from "./open-link-probe.mjs";
import { applicationOf } from "./start-cogwork.mjs";

const link = "cogwork://attention?focus=test";

const linkEvent = process.platform === "darwin" ? "open-url" : "second-instance";

const windowIsShown = (app: ElectronApplication) => Effect.promise(() => windowShows(app));

const windowIsShownInTime = (app: ElectronApplication) =>
  windowIsShown(app).pipe(
    Effect.repeat({
      until: (shown) => shown,
      schedule: Schedule.spaced("100 millis"),
      times: 50,
    }),
  );

const rejectionOf = (call: () => Promise<void>) =>
  Effect.promise(call).pipe(
    Effect.as({ message: "The call did not reject." }),
    Effect.catchDefect(Effect.succeed),
  );

describe("openLink", () => {
  it.live("[AS-2343] gives a link to the main process with the event of the platform", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork<OpenLinkVerbs>();
      const app = applicationOf(cogwork);
      // The app shows its window at the first paint, which can come after the start and undo the hide.
      yield* Effect.promise(() => cogwork.window.getByRole("button", { name: "Account" }).waitFor());
      assert.isTrue(yield* windowIsShownInTime(app));
      yield* Effect.promise(() => hideWindow(app));
      const linkEvents = yield* Effect.promise(() => recordLinkEvents(app));

      const refused = yield* rejectionOf(() => cogwork.openLink("https://example.com/"));
      assert.propertyVal(refused, "message", "`https://example.com/` is not a `cogwork://` link.");
      assert.deepStrictEqual(yield* Effect.promise(linkEvents), []);
      assert.isFalse(yield* windowIsShown(app));

      yield* Effect.promise(() => cogwork.openLink(link));
      assert.deepStrictEqual(yield* Effect.promise(linkEvents), [{ name: linkEvent, links: [link] }]);
      assert.isTrue(yield* windowIsShownInTime(app));

      yield* Effect.promise(() => app.close());
      const notRunning = yield* rejectionOf(() => cogwork.openLink(link));
      assert.propertyVal(notRunning, "message", "The app of the instance does not run.");
    }),
  );
});
