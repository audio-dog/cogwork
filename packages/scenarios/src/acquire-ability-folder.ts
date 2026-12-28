import { Effect } from "effect";

import { removeFolder, writeAbilityFolder } from "./start-cogwork-probe.mjs";

type AbilityFiles = Parameters<typeof writeAbilityFolder>[0];

const writeAbilities = (names: AbilityFiles) => Effect.promise(() => writeAbilityFolder(names));

export const acquireAbilityFolder = (names: AbilityFiles) =>
  Effect.acquireRelease(writeAbilities(names), (folder) => Effect.promise(() => removeFolder(folder)));
