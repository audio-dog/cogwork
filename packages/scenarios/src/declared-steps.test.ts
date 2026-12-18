import { describe, expect, it } from "vitest";

import { namedRowsProblem } from "./declared-steps.ts";

const finished = { status: "passed", tags: ["@TH-27"], declaredSteps: ["TH-27.1", "TH-27.2"] };

describe("a Scenario that names a row", () => {
  it("has no problem when each declared step ran", () => {
    expect(namedRowsProblem({ ...finished, ranSteps: ["TH-27.2", "TH-27.1"] })).toBeUndefined();
  });

  it.each([
    { name: "a declared step that did not run", change: { ranSteps: ["TH-27.1"] }, problem: "TH-27.2" },
    {
      name: "a step that ran and is not declared",
      change: { declaredSteps: [], ranSteps: ["TH-27.1"] },
      problem: "TH-27.1",
    },
    { name: "a skip at run time", change: { status: "skipped", ranSteps: [] }, problem: "did not run" },
  ])("fails on $name", ({ change, problem }) => {
    expect(namedRowsProblem({ ...finished, ...change })).toContain(problem);
  });

  it("leaves a Scenario that failed to its own error", () => {
    expect(namedRowsProblem({ ...finished, status: "failed", ranSteps: [] })).toBeUndefined();
  });
});
