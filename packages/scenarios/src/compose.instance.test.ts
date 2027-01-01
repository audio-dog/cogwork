import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { ComposeVerbs } from "./abilities/compose.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { addFocusedElement, readField } from "./compose-probe.mjs";
import { rejectionOf } from "./rejection-of.ts";
import { applicationOf, type Cogwork } from "./start-cogwork.mjs";

type ComposeCogwork = Cogwork & ComposeVerbs;

const texts = ["に", "にほ", "日本"];

const composed = {
  text: "日本",
  events: [
    { type: "compositionstart", data: "" },
    { type: "compositionupdate", data: "に" },
    { type: "compositionupdate", data: "にほ" },
    { type: "compositionupdate", data: "日本" },
    { type: "compositionupdate", data: "日本" },
    { type: "compositionend", data: "日本" },
  ],
  carets: [1, 2, 2, 2],
};

const checkFocusedElement = Effect.fn("checkFocusedElement")(function* ({ window, compose }: ComposeCogwork) {
  yield* Effect.promise(() => compose(texts));
  assert.deepStrictEqual(yield* Effect.promise(() => readField(window)), composed);
});

const checkRejection = Effect.fn("checkRejection")(function* (
  { compose }: ComposeCogwork,
  given: ReadonlyArray<string>,
  message: string,
) {
  assert.propertyVal(yield* rejectionOf(() => compose(given)), "message", message);
});

const noTextField =
  "`compose` writes at the focus, and the focus is in no text field and in no editable element.";

describe("the input method of an instance", () => {
  it.live("[AS-2342] writes a word with a composition in a text field and in an editable element", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork<ComposeVerbs>();
      const { window } = cogwork;
      yield* Effect.promise(() => addFocusedElement(window, "textarea"));
      yield* checkFocusedElement(cogwork);
      yield* Effect.promise(() => addFocusedElement(window, "div", { contentEditable: "true" }));
      yield* checkFocusedElement(cogwork);
      yield* checkRejection(cogwork, [], "`compose` needs one text or more.");
      yield* Effect.promise(() => addFocusedElement(window, "button"));
      yield* checkRejection(cogwork, texts, noTextField);
      yield* Effect.promise(() => addFocusedElement(window, "input", { type: "time" }));
      yield* checkRejection(cogwork, texts, noTextField);
      yield* Effect.promise(() => applicationOf(cogwork).close());
      yield* checkRejection(cogwork, texts, "The app of the instance does not run, or it has no window yet.");
    }),
  );
});
