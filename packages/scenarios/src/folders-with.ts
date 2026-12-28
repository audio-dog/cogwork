import { Effect, FileSystem } from "effect";

export const foldersWith = Effect.fn("foldersWith")(function* (folders: ReadonlyArray<string>, name: string) {
  const fs = yield* FileSystem.FileSystem;
  return yield* Effect.filter(folders, (folder) => fs.exists(`${folder}/${name}`));
});
