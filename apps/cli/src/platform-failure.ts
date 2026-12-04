import * as Effect from "effect/Effect";
import type * as PlatformError from "effect/PlatformError";
import * as Predicate from "effect/Predicate";

export const describe = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

export const recoverNotFound =
  <A, E>(recovered: Effect.Effect<A>, fail: (error: PlatformError.PlatformError) => E) =>
  (error: PlatformError.PlatformError) =>
    Predicate.isTagged(error.reason, "NotFound") ? recovered : Effect.fail(fail(error));
