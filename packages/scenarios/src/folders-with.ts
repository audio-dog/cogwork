import { Effect, FileSystem } from "effect";

/** The folders that have a file with the name. */
export const foldersWith = Effect.fn("foldersWith")(function* (folders: ReadonlyArray<string>, name: string) {
  const fs = yield* FileSystem.FileSystem;
  return yield* Effect.filter(folders, (folder) => fs.exists(`${folder}/${name}`));
});
