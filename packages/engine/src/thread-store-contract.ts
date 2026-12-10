import * as Effect from "effect/Effect";

const contractErrors = { range: RangeError, type: TypeError, cursor: Error };

export const refuse = (kind: keyof typeof contractErrors, message: string) =>
  Effect.die(new contractErrors[kind](message));
