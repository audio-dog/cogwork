import type { CallerFacts, CogworkTool } from "./tool-definition";

export const toolListOf = <R>(definitions: ReadonlyArray<CogworkTool<R>>, caller: CallerFacts) =>
  definitions.filter(({ listedFor }) => listedFor(caller));
