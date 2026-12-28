import { Effect } from "effect";

import { type CogworkOptions, startCogwork, type StartedCogwork } from "./start-cogwork.mjs";

const start = <Verbs>(options: CogworkOptions) => Effect.promise(() => startCogwork<Verbs>(options));

const stopStarted = ({ stop }: Pick<StartedCogwork, "stop">) => Effect.promise(() => stop());

/** `Verbs` is the typedef of the abilities that the test uses, for example `ChooseFolderVerbs`. */
export const acquireCogwork = <Verbs = unknown>(options: CogworkOptions = {}) =>
  Effect.acquireRelease(start<Verbs>(options), stopStarted).pipe(Effect.map(({ cogwork }) => cogwork));
