import { describe, expect, it } from "vitest";

import { facetFromSlug, facetSlug, facets } from "./customize-facets";

describe("facet slugs", () => {
  it("round-trips every facet through its slug", () => {
    for (const facet of facets) expect(facetFromSlug(facetSlug(facet))).toBe(facet);
  });

  it("rejects an unknown slug so the route can redirect", () => {
    expect(facetFromSlug("operations")).toBeUndefined();
    expect(facetFromSlug("nope")).toBeUndefined();
    expect(facetFromSlug("")).toBeUndefined();
    expect(facetFromSlug("mcp-server")).toBeUndefined();
  });
});
