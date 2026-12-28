import { Effect } from "effect";

/** The error of a promise that rejects. */
export const rejectionOf = <A>(start: () => Promise<A>) =>
  Effect.promise(start).pipe(
    Effect.as({ message: "The promise did not reject." }),
    Effect.catchDefect(Effect.succeed),
  );
