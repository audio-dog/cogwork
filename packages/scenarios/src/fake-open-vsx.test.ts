import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber, FileSystem } from "effect";

import { jsonOf, startHosts } from "./fake-open-vsx-client.mjs";
import { readPackage } from "./fake-open-vsx-probe.mjs";
import { makeFakeOpenVsx } from "./fake-open-vsx.mjs";
import { waitUntil } from "./wait-until.mjs";

const registryHost = "open-vsx.org";
const fileHost = "openvsx.eclipsecontent.org";
const searchPath =
  "/api/-/search?query=calm+themes&category=Themes&sortBy=downloadCount&sortOrder=desc&size=16";
const searchUrl = `https://${registryHost}${searchPath}`;
const nightPackUrl = `https://${registryHost}/api/acme/night-pack`;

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
const ocean = {
  name: "Ocean",
  publisher: "blue",
  downloads: 3000,
  rating: 3,
  date: "2026-12-01T08:00:00Z",
  description: "Calm themes of the sea",
  source: "https://github.com/blue/ocean",
  themes: [{ name: "Deep", mode: "dark" as const, colors: { "editor.background": "#001122" } }],
};
const nightPackResult = {
  namespace: "acme",
  name: "night-pack",
  displayName: "Night Pack",
  version: "1.0.0",
  downloadCount: 1200,
  averageRating: 4.5,
  timestamp: "2026-11-02T08:00:00Z",
  description: "Two calm themes",
};
const oceanResult = {
  namespace: "blue",
  name: "ocean",
  displayName: "Ocean",
  version: "1.0.0",
  downloadCount: 3000,
  averageRating: 3,
  timestamp: "2026-12-01T08:00:00Z",
  description: "Calm themes of the sea",
};

const toRegistry = (path: string) => ({ method: "GET", host: registryHost, path });

const toBothHosts = (method: string, file: string) => [
  { method, host: registryHost, path: `/api/acme/night-pack/1.0.0/file/${file}` },
  { method, host: fileHost, path: `/acme/night-pack/1.0.0/${file}` },
];

type Servers = Awaited<ReturnType<typeof startHosts>>;

const start = (hosts: Parameters<typeof startHosts>[0]) => Effect.promise(() => startHosts(hosts));

const acquireFake = Effect.fn("acquireFake")(function* () {
  const { hosts, openVsx } = makeFakeOpenVsx();
  const servers = yield* Effect.acquireRelease(start(hosts), ({ close }) => Effect.promise(close));
  openVsx.extension(nightPack);
  openVsx.extension(ocean);
  return { openVsx, servers };
});

const ask = (servers: Servers, url: string, method?: string) =>
  Effect.promise(() => servers.ask(url, method));

const read = Effect.fn("read")(function* (servers: Servers, url: string) {
  const answer = yield* ask(servers, url);
  assert.strictEqual(answer.status, 200);
  return jsonOf(answer);
});

const askForFile = Effect.fn("askForFile")(function* (servers: Servers, url: string, method?: string) {
  const { status, location = "" } = yield* ask(servers, url, method);
  assert.strictEqual(status, 302);
  assert.strictEqual(new URL(location).host, fileHost);
  const file = yield* ask(servers, location, method);
  assert.strictEqual(file.status, 200);
  return file;
});

describe("the fake Open VSX with no app", () => {
  it.live("[AS-2347] answers the requests of t3code for a search and for the package of an extension", () =>
    Effect.gen(function* () {
      const { openVsx, servers } = yield* acquireFake();
      assert.deepStrictEqual(yield* read(servers, searchUrl), { extensions: [oceanResult, nightPackResult] });
      assert.deepInclude(yield* read(servers, `https://${registryHost}/api/blue/ocean`), {
        ...oceanResult,
        license: "MIT",
        repository: "https://github.com/blue/ocean",
      });
      const { files, ...details } = yield* read(servers, nightPackUrl);
      assert.deepStrictEqual(details, {
        ...nightPackResult,
        license: "MIT",
        repository: "https://github.com/acme/night-pack",
      });

      const manifest = yield* askForFile(servers, files.manifest);
      const { length } = yield* askForFile(servers, files.download, "HEAD");
      const checksum = yield* askForFile(servers, files.sha256);
      const vsix = yield* askForFile(servers, files.download);
      assert.strictEqual(length, String(vsix.body.length));
      const digest = yield* Effect.promise(() => crypto.subtle.digest("SHA-256", vsix.body));
      assert.strictEqual(checksum.body.toString("utf8"), Buffer.from(digest).toString("hex"));

      const fs = yield* FileSystem.FileSystem;
      const folder = yield* fs.makeTempDirectoryScoped();
      const contents = yield* Effect.promise(() => readPackage(folder, vsix.body.toString("base64")));
      const packageJson = jsonOf(manifest);
      assert.deepStrictEqual(contents["extension/package.json"], packageJson);
      const themes: ReadonlyArray<{ label: string; uiTheme: string; path: string }> =
        packageJson.contributes.themes;
      assert.deepStrictEqual(
        themes.map(({ label, uiTheme, path }) => ({
          label,
          uiTheme,
          file: contents[path.replace("./", "extension/")],
        })),
        [
          {
            label: "Night Dawn",
            uiTheme: "vs",
            file: { name: "Night Dawn", type: "light", colors: { "editor.background": "#ffffff" } },
          },
          {
            label: "Night Dusk",
            uiTheme: "vs-dark",
            file: { name: "Night Dusk", type: "dark", colors: { "editor.background": "#101020" } },
          },
        ],
      );

      assert.deepStrictEqual(openVsx.requests(), [
        toRegistry(searchPath),
        toRegistry("/api/blue/ocean"),
        toRegistry("/api/acme/night-pack"),
        ...toBothHosts("GET", "package.json"),
        ...toBothHosts("HEAD", "acme.night-pack-1.0.0.vsix"),
        ...toBothHosts("GET", "acme.night-pack-1.0.0.sha256"),
        ...toBothHosts("GET", "acme.night-pack-1.0.0.vsix"),
      ]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2347] replaces an extension, holds a request until the release, and gives a failure", () =>
    Effect.gen(function* () {
      const { openVsx, servers } = yield* acquireFake();
      openVsx.extension({ ...nightPack, description: "New calm themes" });
      assert.deepStrictEqual(yield* read(servers, searchUrl), {
        extensions: [oceanResult, { ...nightPackResult, description: "New calm themes" }],
      });

      openVsx.hold();
      const onHold = yield* read(servers, nightPackUrl).pipe(Effect.forkChild({ startImmediately: true }));
      yield* Effect.promise(() =>
        waitUntil(() => openVsx.requests().length === 2, "3 seconds", "The fake got no request"),
      );
      openVsx.extension({ ...nightPack, description: "Changed during the hold" });
      openVsx.release();
      assert.deepInclude(yield* Fiber.join(onHold), { description: "Changed during the hold" });

      openVsx.answer(503);
      assert.strictEqual((yield* ask(servers, nightPackUrl)).status, 503);
      openVsx.answer(200);
      assert.deepInclude(yield* read(servers, nightPackUrl), { name: "night-pack" });

      assert.deepStrictEqual(openVsx.requests(), [
        toRegistry(searchPath),
        ...Array.from({ length: 3 }, () => toRegistry("/api/acme/night-pack")),
      ]);
    }),
  );
});
