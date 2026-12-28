import { Effect } from "effect";

import { prepareInstance } from "./instance.mjs";

const prepare = () => Effect.promise(() => prepareInstance());

export const acquireInstance = () => Effect.acquireRelease(prepare(), ({ remove }) => Effect.promise(remove));
