import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber } from "effect";

import type { OpenVsxVerbs } from "./abilities/open-vsx.mjs";
import { askListener, readFromListener, readFromWindow, readPackage } from "./fake-open-vsx-probe.mjs";
import { makeFakeOpenVsx } from "./fake-open-vsx.mjs";
import { applicationOf, type Cogwork, startCogwork } from "./start-cogwork.mjs";
import { waitUntil } from "./wait-until.mjs";
import { askFromNode, askFromWindow } from "./web-files-probe.mjs";

type OpenVsxCogwork = Cogwork & OpenVsxVerbs;

const registry = "https://open-vsx.org";
const files = `${registry}/api/acme/night-pack/1.0.0/file`;
const nightPack = {
  name: "Night Pack",
  publisher: "acme",
  downloads: 1200,
  rating: 4.5,
  date: "2026-11-02T08:00:00Z",
  description: "Two calm themes",
  source: "https://github.com/acme/night-pack",
  themes: [
    { name: "Night Dawn", mode: "light" as const, colors: { "editor.background": "#ffffff" } },
    { name: "Night Dusk", mode: "dark" as const, colors: { "editor.background": "#101020" } },
  ],
};
const nightPackSummary = {
  namespace: "acme",
  name: "night-pack",
  displayName: "Night Pack",
  version: "1.0.0",
  downloadCount: 1200,
  averageRating: 4.5,
  timestamp: "2026-11-02T08:00:00Z",
  description: "Two calm themes",
};
const manifest = {
  publisher: "acme",
  name: "night-pack",
  displayName: "Night Pack",
  version: "1.0.0",
  license: "MIT",
  contributes: {
    themes: [
      { label: "Night Dawn", uiTheme: "vs", path: "./themes/1.json" },
      { label: "Night Dusk", uiTheme: "vs-dark", path: "./themes/2.json" },
    ],
  },
};
const themes = nightPack.themes.slice(0, 1);
const oceanPack = {
  name: "Ocean",
  publisher: "blue",
  downloads: 3000,
  rating: 3,
  date: "2026-12-01T08:00:00Z",
  themes,
};
const forestPack = {
  name: "Forest",
  publisher: "green",
  downloads: 2000,
  rating: 5,
  date: "2026-10-01T08:00:00Z",
  themes,
};

const searchPath = (query: string, sortBy = "relevance") =>
  `/api/-/search?query=${query}&category=Themes&sortBy=${sortBy}&sortOrder=desc&size=16`;

const start = () => Effect.promise(() => startCogwork<OpenVsxVerbs>());

const askWindow = (cogwork: Cogwork, url: string) =>
  Effect.promise(() => askFromWindow(applicationOf(cogwork), url));

const readWindow = (cogwork: Cogwork, url: string) =>
  Effect.promise(() => readFromWindow(applicationOf(cogwork), url));

const search = Effect.fn("search")(function* (cogwork: Cogwork, query: string, sortBy?: string) {
  const url = `${registry}${searchPath(query, sortBy)}`;
  const { extensions }: { extensions: ReadonlyArray<typeof nightPackSummary> } = yield* readWindow(
    cogwork,
    url,
  );
  return extensions;
});

const namesOf = Effect.fn("namesOf")(function* (cogwork: Cogwork, query: string, sortBy?: string) {
  return (yield* search(cogwork, query, sortBy)).map(({ name }) => name);
});

const checkPackage = Effect.fn("checkPackage")(function* (cogwork: OpenVsxCogwork) {
  cogwork.openVsx.extension(nightPack);
  assert.deepStrictEqual(yield* search(cogwork, "night"), [nightPackSummary]);
  assert.deepStrictEqual(yield* readWindow(cogwork, `${registry}/api/acme/night-pack`), {
    ...nightPackSummary,
    license: "MIT",
    repository: "https://github.com/acme/night-pack",
    files: {
      manifest: `${files}/package.json`,
      sha256: `${files}/acme.night-pack-1.0.0.sha256`,
      download: `${files}/acme.night-pack-1.0.0.vsix`,
    },
  });
  assert.deepStrictEqual(yield* readWindow(cogwork, `${files}/package.json`), manifest);

  const checksum = yield* askWindow(cogwork, `${files}/acme.night-pack-1.0.0.sha256`);
  const vsix = yield* askWindow(cogwork, `${files}/acme.night-pack-1.0.0.vsix`);
  const bytes = Buffer.from(vsix.body, "base64");
  const digest = yield* Effect.promise(() => crypto.subtle.digest("SHA-256", bytes));
  assert.strictEqual(
    Buffer.from(checksum.body, "base64").toString("utf8"),
    Buffer.from(digest).toString("hex"),
  );
  assert.strictEqual(vsix.headers["content-length"], String(bytes.length));
  const contents = yield* Effect.promise(() => readPackage(cogwork.instanceFolder, vsix.body));
  assert.deepStrictEqual(contents, {
    "extension/package.json": manifest,
    "extension/themes/1.json": {
      name: "Night Dawn",
      type: "light",
      colors: { "editor.background": "#ffffff" },
    },
    "extension/themes/2.json": {
      name: "Night Dusk",
      type: "dark",
      colors: { "editor.background": "#101020" },
    },
  });
  assert.deepStrictEqual(cogwork.openVsx.requests().slice(-2), [
    {
      method: "GET",
      host: "open-vsx.org",
      path: "/api/acme/night-pack/1.0.0/file/acme.night-pack-1.0.0.vsix",
    },
    {
      method: "GET",
      host: "openvsx.eclipsecontent.org",
      path: "/acme/night-pack/1.0.0/acme.night-pack-1.0.0.vsix",
    },
  ]);
});

const checkSearch = Effect.fn("checkSearch")(function* (cogwork: OpenVsxCogwork) {
  const { openVsx } = cogwork;
  openVsx.extension(oceanPack);
  openVsx.extension(forestPack);
  const orders = {
    downloadCount: ["ocean", "forest", "night-pack"],
    rating: ["forest", "night-pack", "ocean"],
    timestamp: ["ocean", "night-pack", "forest"],
    relevance: ["night-pack", "ocean", "forest"],
  };
  for (const [sortBy, names] of Object.entries(orders))
    assert.deepStrictEqual(yield* namesOf(cogwork, "", sortBy), names, sortBy);

  const queries = { OCEAN: ["ocean"], Green: ["forest"], "calm%20themes": ["night-pack"], desert: [] };
  for (const [query, names] of Object.entries(queries))
    assert.deepStrictEqual(yield* namesOf(cogwork, query), names, query);

  openVsx.extension({ ...oceanPack, description: "A new text" });
  const [replaced, ...others] = yield* search(cogwork, "ocean");
  assert.deepInclude(replaced, { name: "ocean", description: "A new text" });
  assert.deepStrictEqual(others, []);
});

const askOnHold = Effect.fn("askOnHold")(function* <A>({ openVsx }: OpenVsxCogwork, ask: () => Promise<A>) {
  openVsx.hold();
  const count = openVsx.requests().length;
  const answer = yield* Effect.promise(ask).pipe(Effect.forkChild({ startImmediately: true }));
  yield* Effect.promise(() =>
    waitUntil(() => openVsx.requests().length > count, "10 seconds", "The fake got no request"),
  );
  return answer;
});

const checkFailures = Effect.fn("checkFailures")(function* (cogwork: OpenVsxCogwork) {
  const { openVsx } = cogwork;
  const url = `${registry}${searchPath("night")}`;
  const onHold = yield* askOnHold(cogwork, () => askFromWindow(applicationOf(cogwork), url));
  openVsx.answer(503);
  openVsx.release();
  assert.strictEqual((yield* Fiber.join(onHold)).status, 503);
  assert.strictEqual((yield* askWindow(cogwork, `${registry}/api/acme/night-pack`)).status, 503);
  openVsx.answer(200);
  assert.strictEqual((yield* askWindow(cogwork, url)).status, 200);
  assert.deepStrictEqual(openVsx.requests().slice(-3), [
    { method: "GET", host: "open-vsx.org", path: searchPath("night") },
    { method: "GET", host: "open-vsx.org", path: "/api/acme/night-pack" },
    { method: "GET", host: "open-vsx.org", path: searchPath("night") },
  ]);
});

describe("the fake Open VSX", () => {
  it.live(
    "[AS-2347] gives the window a search and the package of an extension, and a failure or a wait",
    () =>
      Effect.gen(function* () {
        const { cogwork, instance, stop } = yield* Effect.acquireRelease(start(), (started) =>
          Effect.promise(() => started.stop()),
        );
        yield* checkPackage(cogwork);
        yield* checkSearch(cogwork);
        yield* checkFailures(cogwork);

        const onHold = yield* askOnHold(cogwork, () =>
          askFromNode(instance.network.environment, `${registry}/api/acme/night-pack`),
        );
        yield* Effect.promise(() => stop());
        assert.strictEqual((yield* Fiber.join(onHold)).status, 200);
      }),
  );

  it.live("[AS-2347] sends a request for a file to the second host, and lets a page read each status", () =>
    Effect.gen(function* () {
      const { hosts, openVsx } = makeFakeOpenVsx();
      const ask = (host: string, target: string, method?: string) =>
        Effect.promise(() => askListener(hosts[host], target, method));
      openVsx.extension(nightPack);
      const target = "/api/acme/night-pack/1.0.0/file/acme.night-pack-1.0.0.vsix";
      const second = "/acme/night-pack/1.0.0/acme.night-pack-1.0.0.vsix";
      for (const method of ["GET", "HEAD"])
        assert.deepInclude(yield* ask("open-vsx.org", target, method), {
          status: 302,
          origin: "*",
          location: `https://openvsx.eclipsecontent.org${second}`,
        });

      const vsix = yield* ask("openvsx.eclipsecontent.org", second);
      assert.deepInclude(vsix, { status: 200, origin: "*" });
      assert.deepInclude(yield* ask("openvsx.eclipsecontent.org", second, "HEAD"), {
        status: 200,
        length: vsix.length,
        body: "",
      });

      const missing = [
        { host: "open-vsx.org", path: "/api/acme/day-pack", method: "GET" },
        { host: "open-vsx.org", path: searchPath("night", "name"), method: "GET" },
        { host: "open-vsx.org", path: target, method: "POST" },
        { host: "openvsx.eclipsecontent.org", path: target, method: "GET" },
      ];
      for (const { host, path, method } of missing)
        assert.deepInclude(yield* ask(host, path, method), { status: 404, origin: "*" }, path);
      assert.deepStrictEqual(openVsx.requests().slice(-missing.length), missing);

      openVsx.answer(503);
      for (const [host, path] of [
        ["open-vsx.org", target],
        ["openvsx.eclipsecontent.org", second],
      ] as const)
        assert.deepInclude(yield* ask(host, path), { status: 503, origin: "*" });
    }),
  );

  it.effect(
    "[AS-2347] takes an extension with only the necessary keys, and no theme without a background",
    () =>
      Effect.gen(function* () {
        const { hosts, openVsx } = makeFakeOpenVsx();
        openVsx.extension({ name: "Ocean", publisher: "blue", themes });
        const details = yield* Effect.promise(() =>
          readFromListener(hosts["open-vsx.org"], "/api/blue/ocean"),
        );
        assert.deepInclude(details, {
          downloadCount: 0,
          averageRating: 0,
          timestamp: "2026-01-01T00:00:00Z",
          description: "",
        });
        assert.notProperty(details, "repository");

        const colorless = { name: "Bare", mode: "dark" as const, colors: { foreground: "#ffffff" } };
        assert.throws(
          () => openVsx.extension({ name: "Bare Pack", publisher: "blue", themes: [...themes, colorless] }),
          "The theme `Bare` has no colour `editor.background`.",
        );
      }),
  );
});
