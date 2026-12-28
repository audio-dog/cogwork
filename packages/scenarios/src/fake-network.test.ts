import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { acquireFakeNetwork } from "./acquire-fake-network.ts";
import { sendRequests } from "./proxy-requests.mjs";
import { rejectionOf } from "./rejection-of.ts";
import { askFromNode, keyFingerprintOf } from "./web-files-probe.mjs";

const pricesUrl = "https://prices.example/list.json?version=1";
const prices = { url: pricesUrl, type: "application/json", body: '{"first":1}' };
const answered = { status: 200, body: prices.body };
const forbidden = { status: 403, body: "" };

const refusedFiles = [
  { file: { url: "http://prices.example/" }, reason: "It is not a full `https:` address." },
  { file: { url: "prices.example/list.json" }, reason: "It is not a full `https:` address." },
  { file: { url: "https://prices.example:8443/" }, reason: "It has a port or a sign-in." },
  { file: { url: "https://ada:key@prices.example/" }, reason: "It has a port or a sign-in." },
  { file: { url: "https://localhost/" }, reason: "The host is `localhost` or an IP address." },
  { file: { url: "https://10.0.0.1/" }, reason: "The host is `localhost` or an IP address." },
  { file: { url: "https://[::1]/" }, reason: "The host is `localhost` or an IP address." },
  { file: { url: "https://api.github.com/zen" }, reason: "The host has a fake of its own." },
  {
    file: { url: "https://api.model.example/" },
    reason: "The live run reaches the host on the real network.",
  },
  { file: { type: "json" }, reason: "The `type` is not a MIME type." },
];

describe("the proxy of an instance", () => {
  it.live("[FG-02] refuses a host that has no fake, and records the request", () =>
    Effect.gen(function* () {
      const { environment, refused } = yield* acquireFakeNetwork({
        "fake.example": (_request, response) => response.end("the fake host"),
      });
      const answers = yield* Effect.promise(() =>
        sendRequests(environment, [{ url: "https://fake.example/" }, { url: "https://provider.invalid/" }]),
      );
      assert.deepStrictEqual(answers, [{ status: 200, body: "the fake host" }, "no answer"]);
      assert.deepStrictEqual(refused, ["CONNECT provider.invalid:443"]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2346] answers the address of a file, and refuses each other request to its host", () =>
    Effect.gen(function* () {
      const { environment, refused, webFile } = yield* acquireFakeNetwork({});
      yield* Effect.promise(() => webFile({ ...prices, url: `${pricesUrl}#models` }));
      const answers = yield* Effect.promise(() =>
        sendRequests(environment, [
          { url: pricesUrl },
          { url: pricesUrl, method: "POST" },
          { url: "https://prices.example/list.json" },
        ]),
      );
      assert.deepStrictEqual(answers, [answered, forbidden, forbidden]);
      assert.sameMembers([...refused], [`POST ${pricesUrl}`, "GET https://prices.example/list.json"]);

      const headers = { "content-type": "application/json", "content-length": "11" };
      assert.deepStrictEqual(yield* Effect.promise(() => askFromNode(environment, pricesUrl, "HEAD")), {
        status: 200,
        headers,
        body: "",
      });

      yield* Effect.promise(() => webFile({ ...prices, body: '{"second":2}' }));
      assert.deepStrictEqual(yield* Effect.promise(() => sendRequests(environment, [{ url: pricesUrl }])), [
        { status: 200, body: '{"second":2}' },
      ]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2346] takes no file that it cannot give", () =>
    Effect.gen(function* () {
      const { webFile } = yield* acquireFakeNetwork({ "api.github.com": () => {} }, [".model.example"]);
      for (const { file, reason } of refusedFiles) {
        const refusedFile = { ...prices, ...file };
        const error = yield* rejectionOf(() => webFile(refusedFile));
        assert.propertyVal(error, "message", `The proxy cannot give a file at ${refusedFile.url}. ${reason}`);
      }
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2346] gives each host a certificate with the one key that the launch names", () =>
    Effect.gen(function* () {
      const { environment, launchArguments, webFile } = yield* acquireFakeNetwork({
        "fake.example": () => {},
      });
      yield* Effect.promise(() => webFile(prices));
      const fingerprint = yield* Effect.promise(() => keyFingerprintOf(environment, "fake.example"));
      assert.strictEqual(
        yield* Effect.promise(() => keyFingerprintOf(environment, "prices.example")),
        fingerprint,
      );
      assert.deepStrictEqual(launchArguments, [
        `--proxy-server=${environment.HTTPS_PROXY}`,
        `--ignore-certificate-errors-spki-list=${fingerprint}`,
      ]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
