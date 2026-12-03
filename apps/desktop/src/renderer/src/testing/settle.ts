import * as Effect from "effect/Effect";
import { act } from "react";

export const settle = <A>(interaction: () => A) =>
  Effect.promise(() => act(() => Promise.resolve(interaction())));
