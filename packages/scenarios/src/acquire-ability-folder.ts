import { Effect } from "effect";

import { removeFolder, writeAbilityFolder } from "./start-cogwork-probe.mjs";

const write = (names: Parameters<typeof writeAbilityFolder>[0]) =>
  Effect.promise(() => writeAbilityFolder(names));

export const acquireAbilityFolder = (names: Parameters<typeof write>[0]) =>
  Effect.acquireRelease(write(names), (folder) => Effect.promise(() => removeFolder(folder)));
