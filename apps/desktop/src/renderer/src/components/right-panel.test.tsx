import { RegistryContext } from "@effect/atom-react";
import { describe, expect, it } from "@effect/vitest";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { renderToStaticMarkup } from "react-dom/server";

import { rightPanelAtom } from "../store/right-panel";
import { RightPanel } from "./right-panel";

describe("RightPanel", () => {
  it("renders the tab strip in store order", () => {
    const registry = AtomRegistry.make();
    const { openTool } = registry.get(rightPanelAtom);
    openTool("attention");
    openTool("terminal");

    const markup = renderToStaticMarkup(
      <RegistryContext value={registry}>
        <RightPanel />
      </RegistryContext>,
    );

    expect(markup.indexOf("Attention")).toBeLessThan(markup.indexOf("Terminal"));
  });
});
