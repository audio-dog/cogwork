import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, FileSystem } from "effect";

import { copyControlStore } from "./control-store-copy.mjs";

const controlStore = ["control.db", "control.db-shm", "control.db-wal"];

const otherFiles = [
  "control.db.backup",
  "credentials.json",
  "settings.jsonc",
  "cache/logs/main.log",
  "cache/backups/control.db",
  "desktop/Crashpad/completed/one.dmp",
];

const writeFiles = Effect.fn("writeFiles")(function* (folder: string, names: ReadonlyArray<string>) {
  const fs = yield* FileSystem.FileSystem;
  for (const name of names) {
    const file = `${folder}/${name}`;
    yield* fs.makeDirectory(file.slice(0, file.lastIndexOf("/")), { recursive: true });
    yield* fs.writeFileString(file, name);
  }
});

describe("the copy of the Control store of a failed live run", () => {
  it.effect("[LJ-10] holds the files of the Control store and no other file of the Data folder", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const folder = yield* fs.makeTempDirectoryScoped();
      yield* writeFiles(`${folder}/data`, [...controlStore, ...otherFiles]);
      yield* Effect.promise(() => copyControlStore(`${folder}/data`, `${folder}/copy`));
      const copied = yield* fs.readDirectory(`${folder}/copy`, { recursive: true });
      assert.deepStrictEqual(copied.toSorted(), controlStore);
      assert.strictEqual(yield* fs.readFileString(`${folder}/copy/control.db`), "control.db");
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
