import { assert, describe, it } from "@effect/vitest";
import { Cause, Effect } from "effect";

import type { DragFilesVerbs } from "./abilities/drag-files.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { addAreas, takeEvents, writeDraggedFiles } from "./drag-files-probe.mjs";
import { removeFolder } from "./start-cogwork-probe.mjs";
import type { Cogwork } from "./start-cogwork.mjs";

const holdsFiles = { types: ["Files"] };

const writeFiles = () => Effect.promise(writeDraggedFiles);

const acquireDraggedFiles = () =>
  Effect.acquireRelease(writeFiles(), ({ folder }) => Effect.promise(() => removeFolder(folder)));

const takeEventsOf = ({ window }: Cogwork) => Effect.promise(() => takeEvents(window));

const rejectionOf = <Result>(call: () => Promise<Result>) =>
  Effect.tryPromise({ try: call, catch: (cause) => new Cause.UnknownError(cause) }).pipe(
    Effect.flip,
    Effect.map(({ cause }) => cause),
  );

describe("dragFiles", () => {
  it.live("[AS-2340] drags a file and a folder from outside the app over two areas and drops them", () =>
    Effect.gen(function* () {
      const paths = yield* acquireDraggedFiles();
      const cogwork = yield* acquireCogwork<DragFilesVerbs>();
      const { first, second } = yield* Effect.promise(() => addAreas(cogwork.window));

      assert.propertyVal(
        yield* rejectionOf(() => cogwork.dragFiles([paths.file, paths.missing])),
        "code",
        "ENOENT",
      );
      const drag = yield* Effect.promise(() => cogwork.dragFiles([paths.file, paths.subfolder]));
      assert.propertyVal(
        yield* rejectionOf(() => drag.drop()),
        "message",
        "The files are outside the window.",
      );

      yield* Effect.promise(() => drag.over(first));
      assert.deepStrictEqual(yield* takeEventsOf(cogwork), [
        { area: "first", type: "dragenter", ...holdsFiles },
        { area: "first", type: "dragover", ...holdsFiles },
      ]);

      yield* Effect.promise(() => drag.over(second));
      assert.deepStrictEqual(yield* takeEventsOf(cogwork), [
        { area: "second", type: "dragenter", ...holdsFiles },
        { area: "first", type: "dragleave" },
        { area: "second", type: "dragover", ...holdsFiles },
      ]);

      yield* Effect.promise(() => drag.leave());
      assert.deepStrictEqual(yield* takeEventsOf(cogwork), [{ area: "second", type: "dragleave" }]);
      yield* Effect.promise(() => drag.leave());
      assert.propertyVal(
        yield* rejectionOf(() => drag.drop()),
        "message",
        "The files are outside the window.",
      );
      assert.deepStrictEqual(yield* takeEventsOf(cogwork), []);

      yield* Effect.promise(() => drag.over(first));
      yield* Effect.promise(() => drag.drop());
      assert.deepStrictEqual(
        (yield* takeEventsOf(cogwork)).filter((event) => event.type === "drop"),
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
      assert.propertyVal(yield* rejectionOf(() => drag.drop()), "message", usedUp);
      assert.propertyVal(yield* rejectionOf(() => drag.over(first)), "message", usedUp);
      assert.propertyVal(yield* rejectionOf(() => drag.leave()), "message", usedUp);
      assert.deepStrictEqual(yield* takeEventsOf(cogwork), []);
    }),
  );
});
