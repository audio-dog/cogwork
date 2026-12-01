// @vitest-environment happy-dom

import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, vi } from "vitest";

import { BufferedInput } from "./buffered-field";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const settle = (work: () => void) =>
  Effect.promise(() =>
    act(() => {
      work();
      return Promise.resolve();
    }),
  );

describe("BufferedInput", () => {
  it.effect("saves once on blur, even after the typing pause ends", () =>
    Effect.gen(function* () {
      vi.useFakeTimers();
      const saved: Array<string> = [];
      const save = (text: string) => {
        saved.push(text);
        return Promise.resolve(text.trim());
      };
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      yield* settle(() => root.render(<BufferedInput value="Old" label="Name" save={save} />));
      const input = container.querySelector<HTMLInputElement>('input[aria-label="Name"]');
      if (!input) throw new Error("Name input did not render");

      input.focus();
      yield* settle(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "Triage ");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      yield* settle(() => input.blur());
      yield* Effect.promise(() => act(() => vi.advanceTimersByTimeAsync(600)));

      assert.deepStrictEqual(saved, ["Triage "]);
      yield* settle(() => root.unmount());
    }),
  );
});
