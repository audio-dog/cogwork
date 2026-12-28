import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { WebFilesOptions, WebFileVerbs } from "./abilities/web-files.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { daemonEnvironment } from "./daemon-environment.mjs";
import { rejectionOf } from "./rejection-of.ts";
import { applicationOf, type Cogwork, type CogworkOptions, startCogwork } from "./start-cogwork.mjs";
import { askFromNode, askFromWindow } from "./web-files-probe.mjs";

const acquire = (options: CogworkOptions & WebFilesOptions) => acquireCogwork<WebFileVerbs>(options);

const imageBytes =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const image = {
  url: "https://images.example.com/cat.png",
  type: "image/png",
  body: Buffer.from(imageBytes, "base64"),
};
const prices = {
  url: "https://prices.example.com/models.json",
  type: "application/json",
  body: '{"fake-model":{"input_cost_per_token":0.5}}',
};

const checkAnswers = Effect.fn("checkAnswers")(function* (
  cogwork: Cogwork,
  url: string,
  expected: { status: number; type: string | undefined; body: string },
) {
  yield* Effect.promise(() => cogwork.send("GetStatus"));
  // The clock script of the daemon writes the ID of its process into a file of the instance.
  const { NODE_OPTIONS: _clockScript, ...environment } = yield* Effect.promise(() =>
    daemonEnvironment(cogwork.dataFolder),
  );
  const answers = [
    yield* Effect.promise(() => askFromWindow(applicationOf(cogwork), url)),
    yield* Effect.promise(() => askFromNode(environment, url)),
  ];
  assert.deepStrictEqual(
    answers.map(({ status, headers, body }) => ({ status, type: headers["content-type"], body })),
    [expected, expected],
  );
});

const answerOf = (type: string, body: string) => ({
  status: 200,
  type,
  body: Buffer.from(body).toString("base64"),
});

describe("the web files of an instance", () => {
  it.live("[AS-2346] answer the window and the daemon, from the start and while the app runs", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquire({ webFiles: [image] });
      yield* checkAnswers(cogwork, image.url, { status: 200, type: image.type, body: imageBytes });

      yield* Effect.promise(() => cogwork.webFile(prices));
      yield* checkAnswers(cogwork, prices.url, answerOf(prices.type, prices.body));
      yield* checkAnswers(cogwork, "https://prices.example.com/other.json", {
        status: 403,
        type: undefined,
        body: "",
      });

      yield* Effect.promise(() => cogwork.webFile({ ...image, type: "text/plain", body: "no cat" }));
      yield* Effect.promise(() => cogwork.restart());
      yield* checkAnswers(cogwork, image.url, answerOf("text/plain", "no cat"));
    }),
  );

  it.live("[AS-2346] stop the start when the proxy cannot give one of them", () =>
    Effect.gen(function* () {
      const url = "https://api.github.com/cat.png";
      const options: CogworkOptions & WebFilesOptions = { webFiles: [image, { ...image, url }] };
      const error = yield* rejectionOf(() => startCogwork(options));
      assert.propertyVal(
        error,
        "message",
        `The option \`webFiles\` is wrong. The proxy cannot give a file at ${url}. The host has a fake of its own.`,
      );
    }),
  );
});
