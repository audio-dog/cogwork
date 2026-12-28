import { assert, describe, it } from "@effect/vitest";
import { Effect, Option, Schedule } from "effect";

import type { DownloadsVerbs } from "./abilities/downloads.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import {
  cancelDownload,
  clickDownloadLink,
  readDownload,
  startDownload,
  startFileServer,
} from "./downloads-probe.mjs";
import { applicationOf } from "./start-cogwork.mjs";

const first = { name: "notes.md", text: "# Notes" };
const second = { name: "notes.md", text: "# Nötes, again" };
const slow = { name: "slow.md", text: "# Slow notes" };
const last = { name: "last.md", text: "# Last" };

const startServer = () => Effect.promise(startFileServer);

const acquireFileServer = () =>
  Effect.acquireRelease(startServer(), (server) => Effect.promise(() => server.close()));

const readUntilCount = ({ downloads }: DownloadsVerbs, count: number) =>
  Effect.promise(() => downloads()).pipe(
    Effect.repeat({
      until: (files) => files.length >= count,
      schedule: Schedule.spaced("100 millis"),
      times: 100,
    }),
  );

describe("downloads", () => {
  it.live(
    "[AS-3004] keeps each file that the window downloads in the instance folder, and gives its name and text",
    () =>
      Effect.gen(function* () {
        const server = yield* acquireFileServer();
        const cogwork = yield* acquireCogwork<DownloadsVerbs>();
        const app = applicationOf(cogwork);
        const download = (name: string) => Effect.promise(() => startDownload(app, server.urlOf(name)));
        const click = (file: typeof first) => Effect.promise(() => clickDownloadLink(cogwork.window, file));
        const textOf = (file: string) => Effect.promise(() => readDownload(cogwork.dataFolder, file));
        assert.deepStrictEqual(yield* Effect.promise(() => cogwork.downloads()), []);

        yield* click(first);
        assert.deepStrictEqual(yield* readUntilCount(cogwork, 1), [first]);
        assert.strictEqual(yield* textOf("1/notes.md"), first.text);

        yield* click(second);
        assert.deepStrictEqual(yield* readUntilCount(cogwork, 2), [first, second]);
        assert.strictEqual(yield* textOf("1/notes.md"), first.text);
        assert.strictEqual(yield* textOf("2/notes.md"), second.text);

        yield* download("cancelled.md");
        yield* Effect.promise(() => cancelDownload(app));
        yield* download("failed.md");
        server.fail("failed.md");
        assert.deepStrictEqual(yield* Effect.promise(() => cogwork.downloads()), [first, second]);

        yield* download(slow.name);
        yield* click(last);
        const early = yield* Effect.promise(() => cogwork.downloads()).pipe(Effect.timeoutOption("1 second"));
        assert.isTrue(Option.isNone(early));
        server.complete(slow.name);
        assert.deepStrictEqual(yield* readUntilCount(cogwork, 4), [first, second, slow, last]);
      }),
  );
});
