import * as Effect from "effect/Effect";
import { act } from "react";

export const settle = (interaction: () => unknown) =>
  Effect.promise(() => act(() => Promise.resolve(interaction())));
