import { describe, expect, it } from "vitest";

import { searchSettings } from "./settings-catalog";

describe("searchSettings", () => {
  it("returns nothing for an empty or whitespace query", () => {
    expect(searchSettings("")).toEqual([]);
    expect(searchSettings("   ")).toEqual([]);
  });

  it("matches on the setting title", () => {
    const ids = searchSettings("close to hide").map((entry) => entry.id);
    expect(ids).toContain("close-to-hide");
  });

  it("matches on a keyword that is not in the title", () => {
    const ids = searchSettings("tray").map((entry) => entry.id);
    expect(ids).toEqual(["close-to-hide"]);
  });

  it("matches case-insensitively", () => {
    const lower = searchSettings("theme").map((entry) => entry.id);
    const upper = searchSettings("THEME").map((entry) => entry.id);
    expect(upper).toEqual(lower);
    expect(lower).toContain("theme");
  });

  it("does not match on the description", () => {
    const ids = searchSettings("engine").map((entry) => entry.id);
    expect(ids).not.toContain("close-to-hide");
  });
});
