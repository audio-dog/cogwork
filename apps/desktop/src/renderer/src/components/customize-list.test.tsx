// @vitest-environment happy-dom

import { assert, describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { settle } from "../testing/settle";
import { ListSectionRows } from "./customize-list";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const rows = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `row-${index}` }));

describe("ListSectionRows", () => {
  it("collapses past five and says how many are left", () => {
    const markup = renderToStaticMarkup(
      <ListSectionRows items={rows(7)} keyOf={(row) => row.id}>
        {(row) => <p>{row.id}</p>}
      </ListSectionRows>,
    );

    expect(markup).toContain("row-4");
    expect(markup).not.toContain("row-5");
    expect(markup).toContain("Show 2 more");
  });

  it("counts rows, not the nodes a row happens to render", () => {
    // The old version measured `children`, so a row made of two elements counted as two and a row
    // wrapped in a Fragment counted as one for the whole list.
    const markup = renderToStaticMarkup(
      <ListSectionRows items={rows(6)} keyOf={(row) => row.id}>
        {(row) => (
          <>
            <p>{row.id}</p>
            <span>trailing</span>
          </>
        )}
      </ListSectionRows>,
    );

    expect(markup).toContain("Show 1 more");
  });

  it("shows every row and no control when the list is short", () => {
    const markup = renderToStaticMarkup(
      <ListSectionRows items={rows(3)} keyOf={(row) => row.id}>
        {(row) => <p>{row.id}</p>}
      </ListSectionRows>,
    );

    expect(markup).toContain("row-2");
    expect(markup).not.toContain("Show");
  });

  it.effect("expands one list without expanding another list on the same screen", () =>
    Effect.gen(function* () {
      const container = document.createElement("div");
      const root = createRoot(container);
      yield* settle(() =>
        root.render(
          <>
            <section>
              <ListSectionRows items={rows(7)} keyOf={(row) => row.id}>
                {(row) => <p>first-{row.id}</p>}
              </ListSectionRows>
            </section>
            <section>
              <ListSectionRows items={rows(7)} keyOf={(row) => row.id}>
                {(row) => <p>second-{row.id}</p>}
              </ListSectionRows>
            </section>
          </>,
        ),
      );

      const [first] = container.querySelectorAll("button");
      yield* settle(() => first?.click());

      assert.include(container.textContent, "first-row-6");
      assert.notInclude(container.textContent, "second-row-6");
      assert.include(container.textContent, "Show 2 more");
      yield* settle(() => root.unmount());
    }),
  );
});
