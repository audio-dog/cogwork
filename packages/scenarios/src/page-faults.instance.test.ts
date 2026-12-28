import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { PageFaultVerbs } from "./abilities/page-faults.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { loadPageAgain, preloadPage, readPage } from "./page-faults-probe.mjs";
import type { Cogwork } from "./start-cogwork.mjs";

type PageCogwork = Cogwork & PageFaultVerbs;

const homePage = { pathname: "/", failure: null };
const homePageFailed = { pathname: "/", failure: { isError: true, message: "" } };

const checkMessage = Effect.fn("checkMessage")(function* ({ window, failPage, openAddress }: PageCogwork) {
  const message = "The page is broken";
  yield* Effect.promise(() => failPage({ message, times: 1 }));
  yield* Effect.promise(() => openAddress("/"));
  yield* Effect.promise(() => window.getByText(message).first().waitFor({ timeout: 10_000 }));
  yield* Effect.promise(() => openAddress("/"));
  assert.strictEqual(yield* Effect.promise(() => window.getByText(message).count()), 0);
  assert.deepStrictEqual(yield* Effect.promise(() => readPage(window)), homePage);
});

const checkTimes = Effect.fn("checkTimes")(function* ({ window, failPage, openAddress }: PageCogwork) {
  yield* Effect.promise(() => failPage({ times: 2 }));
  yield* Effect.promise(() => preloadPage(window, "/"));
  yield* Effect.promise(() => openAddress("/"));
  assert.deepStrictEqual(yield* Effect.promise(() => readPage(window)), homePageFailed);
  yield* Effect.promise(() => loadPageAgain(window));
  assert.deepStrictEqual(yield* Effect.promise(() => readPage(window)), homePageFailed);
  yield* Effect.promise(() => openAddress("/"));
  assert.deepStrictEqual(yield* Effect.promise(() => readPage(window)), homePage);
});

const checkAddress = Effect.fn("checkAddress")(function* ({ window, openAddress }: PageCogwork) {
  yield* Effect.promise(() => openAddress("/no-such-page"));
  assert.propertyVal(yield* Effect.promise(() => readPage(window)), "pathname", "/no-such-page");
  yield* Effect.promise(() => openAddress("/"));
  assert.deepStrictEqual(yield* Effect.promise(() => readPage(window)), homePage);
});

describe("the pages of an instance", () => {
  it.live("[AS-6903] fails the next loads of a page, and opens an address that is no page", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork<PageFaultVerbs>();
      yield* checkMessage(cogwork);
      yield* checkTimes(cogwork);
      yield* checkAddress(cogwork);
    }),
  );
});
