import { Match, Predicate } from "effect";

type Event = { readonly _tag: "A" } | { readonly _tag: "B" };

export const isA = Predicate.isTagged("A");

export const label = (event: Event) =>
  Match.value(event).pipe(
    Match.tag("A", () => "a"),
    Match.tag("B", () => "b"),
    Match.exhaustive,
  );
