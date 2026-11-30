import { Effect } from "effect";

const fallback = Effect.succeed<number>(0);

export const value = Effect.succeed(1).pipe(
  Effect.map((number) => number + 1),
  Effect.orElse(() => fallback),
);
