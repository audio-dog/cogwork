import { describe, expect, it } from "vitest";

import { declaredStepsProblem } from "./declared-steps.ts";

describe("the declared steps of a Scenario", () => {
  it("agree when each declared step ran", () => {
    expect(declaredStepsProblem(["TH-27.1", "TH-27.2"], ["TH-27.2", "TH-27.1"])).toBeUndefined();
  });

  it.each([
    {
      name: "a declared step that did not run",
      declared: ["TH-27.1", "TH-27.2"],
      ran: ["TH-27.1"],
      id: "TH-27.2",
    },
    { name: "a step that ran and is not declared", declared: [], ran: ["TH-27.1"], id: "TH-27.1" },
  ])("name $name", ({ declared, ran, id }) => {
    expect(declaredStepsProblem(declared, ran)).toContain(id);
  });
});
