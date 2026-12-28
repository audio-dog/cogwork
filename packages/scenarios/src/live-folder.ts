import { Effect } from "effect";

import { createFolder, removeFolder } from "./live-probe.mjs";

const create = (files: Record<string, string>) => Effect.promise(() => createFolder(files));

export const acquireFolder = (files: Record<string, string> = {}) =>
  Effect.acquireRelease(create(files), (folder) => Effect.promise(() => removeFolder(folder)));
