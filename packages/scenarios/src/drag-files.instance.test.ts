import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { DragFilesVerbs } from "./abilities/drag-files.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { addAreas, rejectionOf, takeEvents, writeDraggedFiles } from "./drag-files-probe.mjs";
import { removeFolder } from "./start-cogwork-probe.mjs";
import type { Cogwork } from "./start-cogwork.mjs";

const files = { types: ["Files"] };

const writeFiles = () => Effect.promise(writeDraggedFiles);

const acquireDraggedFiles = () =>
  Effect.acquireRelease(writeFiles(), ({ folder }) => Effect.promise(() => removeFolder(folder)));

const eventsOf = ({ window }: Cogwork) => Effect.promise(() => takeEvents(window));

const rejection = (call: Parameters<typeof rejectionOf>[0]) => Effect.promise(() => rejectionOf(call));

describe("dragFiles", () => {
  it.live("[AS-2340] drags a file and a folder from outside the app over two areas and drops them", () =>
    Effect.gen(function* () {
      const paths = yield* acquireDraggedFiles();
      const cogwork = yield* acquireCogwork<DragFilesVerbs>();
      const { first, second } = yield* Effect.promise(() => addAreas(cogwork.window));

      assert.match(yield* rejection(() => cogwork.dragFiles([paths.file, paths.missing])), /^ENOENT: /);
      const drag = yield* Effect.promise(() => cogwork.dragFiles([paths.file, paths.subfolder]));
      assert.strictEqual(yield* rejection(() => drag.drop()), "The files are outside the window.");

      yield* Effect.promise(() => drag.over(first));
      assert.deepStrictEqual(yield* eventsOf(cogwork), [
        { area: "first", type: "dragenter", ...files },
        { area: "first", type: "dragover", ...files },
      ]);

      yield* Effect.promise(() => drag.over(second));
      assert.deepStrictEqual(yield* eventsOf(cogwork), [
        { area: "second", type: "dragenter", ...files },
        { area: "first", type: "dragleave" },
        { area: "second", type: "dragover", ...files },
      ]);

      yield* Effect.promise(() => drag.leave());
      assert.deepStrictEqual(yield* eventsOf(cogwork), [{ area: "second", type: "dragleave" }]);
      yield* Effect.promise(() => drag.leave());
      assert.strictEqual(yield* rejection(() => drag.drop()), "The files are outside the window.");
      assert.deepStrictEqual(yield* eventsOf(cogwork), []);

      yield* Effect.promise(() => drag.over(first));
      yield* Effect.promise(() => drag.drop());
      assert.deepStrictEqual(
        (yield* eventsOf(cogwork)).filter((event) => event.type === "drop"),
        [
          {
            area: "first",
            type: "drop",
            dropped: [
              { name: "notes.txt", isDirectory: false, size: 11 },
              { name: "pictures", isDirectory: true },
            ],
          },
        ],
      );

      const usedUp = "The files are dropped already.";
      assert.strictEqual(yield* rejection(() => drag.drop()), usedUp);
      assert.strictEqual(yield* rejection(() => drag.over(first)), usedUp);
      assert.strictEqual(yield* rejection(() => drag.leave()), usedUp);
      assert.deepStrictEqual(yield* eventsOf(cogwork), []);
    }),
  );
});
