import { Effect } from "effect";

import { type CogworkOptions, startCogwork } from "./start-cogwork.mjs";

const start = <Verbs>(options: CogworkOptions) => Effect.promise(() => startCogwork<Verbs>(options));

/** `Verbs` is the typedef of the abilities that the test uses, for example `ChooseFolderVerbs`. */
export const acquireCogwork = <Verbs = unknown>(options: CogworkOptions = {}) =>
  Effect.acquireRelease(start<Verbs>(options), ({ stop }) => Effect.promise(() => stop())).pipe(
    Effect.map(({ cogwork }) => cogwork),
  );
