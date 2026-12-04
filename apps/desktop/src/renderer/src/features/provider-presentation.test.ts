import { describe, expect, it } from "vitest";

import { providerGlyph, providerLabel } from "./provider-presentation";

describe("provider presentation", () => {
  it("renders a provider it has no entry for under its own name", () => {
    expect(providerLabel("replay")).toBe("replay");
    expect(providerGlyph("replay")).toBe("sparkle");
  });
});
