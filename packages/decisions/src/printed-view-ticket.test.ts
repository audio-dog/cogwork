import { describe, expect, it } from "@effect/vitest";

import { namedInOtherTickets, printTicketBody } from "./printed-view.ts";
import {
  editItem,
  labelItem,
  nameDecision,
  pinFeature,
  renameFeature,
  renameLine,
  rows,
  rowsWith,
  triggerFeature,
  uiRule,
} from "./report-fixtures.ts";
import { indexRows } from "./row-index.ts";

const index = indexRows(rows);

const timesInFull = (body: string, id: string) => body.split(`**${id}** (`).length - 1;

const rowsOfTheRename = ["TH-27", "TH-27.1", "CM-12", "LP-44", "LP-45", "AS-01"];

describe("a row in the printed view of a build ticket", () => {
  const lastPart = { label: "#21", body: "Serves: TH-27.1, TH-27\n" };
  const printedBeside = (others: ReadonlyArray<typeof lastPart>) =>
    printTicketBody(index, lastPart.body, namedInOtherTickets([...others, lastPart])(lastPart.label));

  it("prints one time in a ticket that names a line of a feature and the feature", () => {
    const printed = printedBeside([]);

    expect(rowsOfTheRename.map((id) => timesInFull(printed, id))).toEqual([1, 1, 1, 1, 1, 1]);
    expect(printed).toContain("  - Acceptance lines\n    - **TH-27.1** (acceptance line");
    expect(printed).not.toContain("A part of");
    expect(printed).not.toContain("Rows that the lines of this ticket cite");
  });

  it("prints one time when the `Serves:` line names it two times", () => {
    expect(timesInFull(printTicketBody(index, "Serves: CM-12, CM-12\n"), "CM-12")).toBe(1);
  });

  it("stays at the top of a ticket that names it when a different ticket names it also", () => {
    const printed = printedBeside([{ label: "#20", body: "Serves: TH-27.1\n" }]);

    expect(printed).toContain("\n- **TH-27.1** (acceptance line");
    expect(printed).toContain("    - In #20: TH-27.1\n");
    expect(timesInFull(printed, "TH-27.1")).toBe(1);
  });

  it("prints under the first of two features of the ticket that list it, and the second names it", () => {
    const shared = indexRows(rowsWith({ ...triggerFeature, bears: [nameDecision.id] }));
    const renameFirst = printTicketBody(shared, "Serves: TH-27, AU-03\n");
    const triggerFirst = printTicketBody(shared, "Serves: AU-03, TH-27\n");

    expect(timesInFull(renameFirst, "CM-12")).toBe(1);
    expect(renameFirst).toContain("  - Rows that bear on it\n    - In this ticket, under TH-27: CM-12\n");
    expect(timesInFull(triggerFirst, "CM-12")).toBe(1);
    expect(triggerFirst).toContain("    - In this ticket, under AU-03: CM-12\n");
    expect(triggerFirst).toContain("  - Rows that bear on it\n    - **CM-12** (decision");
  });

  it("stays at the top of a ticket that names a feature and its journey, and the journey names it", () => {
    const printed = printTicketBody(index, "Serves: TH-27, JO-01\n");

    expect(printed).toContain("\n- **TH-27** (feature");
    expect(printed).toContain("  - Features\n    - In this ticket: TH-27\n");
    expect(printTicketBody(index, "Serves: JO-01\n")).toContain("  - Features\n    - **TH-27** (feature");
  });

  it("prints the feature of a line one time when a feature or a journey of the ticket has it also", () => {
    const listed = indexRows(rowsWith({ ...pinFeature, bears: [renameFeature.id] }));
    const cited = indexRows(rowsWith({ ...renameLine, cites: [renameFeature.id] }));
    const underAFeature = printTicketBody(listed, "Serves: TH-27.1, TH-30\n");
    const underAJourney = printTicketBody(index, "Serves: JO-01, TH-27.1\n");
    const citedByItsLine = printTicketBody(cited, "Serves: TH-27.1\n");

    expect(timesInFull(underAFeature, "TH-27")).toBe(1);
    expect(underAFeature).toContain("- A part of **TH-27** (feature");
    expect(underAFeature).toContain("  - Rows that bear on it\n    - In this ticket: TH-27\n");
    expect(timesInFull(underAJourney, "TH-27")).toBe(1);
    expect(underAJourney).toContain("  - Features\n    - In this ticket: TH-27\n");
    expect(timesInFull(citedByItsLine, "TH-27")).toBe(1);
    expect(citedByItsLine).toContain("- A part of **TH-27** (feature");
  });

  it("prints a rule one time when a feature of the ticket lists it, or when the ticket names it", () => {
    const forScreens = { ...uiRule, when: "prototype-item" as const };
    const listed = indexRows(
      rowsWith(forScreens, { ...renameFeature, bears: [...renameFeature.bears, uiRule.id] }),
    );
    const underTheFeature = printTicketBody(listed, "Serves: TH-27\n");

    expect(timesInFull(underTheFeature, "R-01")).toBe(1);
    expect(underTheFeature).toContain("    - **R-01** (rule,");
    expect(timesInFull(printTicketBody(index, "Serves: R-01, CM-12\n"), "R-01")).toBe(1);
  });
});

describe("the list of the other features below the rows of a build ticket", () => {
  const sentence = 'A row or a file above that has "Also of"';

  it("names a feature that a row that a line of the ticket cites is also of", () => {
    const cited = indexRows(rowsWith({ ...pinFeature, bears: [editItem.id] }));
    const printed = printTicketBody(cited, "Serves: TH-27.1\n");

    expect(printed).toContain("  - **LP-44** (prototype item");
    expect(printed).toContain(" · Also of TH-30\n");
    expect(printed).toContain(sentence);
    expect(printed).toContain("- **TH-30** (Later) A person pins a thread.");
  });

  it("names a feature that lists a feature of a journey of the ticket", () => {
    const listed = indexRows(rowsWith({ ...pinFeature, bears: [renameFeature.id] }));

    expect(printTicketBody(listed, "Serves: JO-01\n")).toContain(
      "- **TH-30** (Later) A person pins a thread.",
    );
  });

  it("names a feature that lists the feature of which the ticket builds a part", () => {
    const part = indexRows(rowsWith({ ...pinFeature, bears: [renameFeature.id] }));
    const printed = printTicketBody(part, "Serves: TH-27.1\n");

    expect(printed).toMatch(/- A part of \*\*TH-27\*\* .* · Also of TH-30\n/);
    expect(printed).toContain(sentence);
    expect(printed).toContain("- **TH-30** (Later) A person pins a thread.");
  });
});

describe("the proof list of a build ticket", () => {
  it("asks no picture compare for a prototype row that is not a product row", () => {
    const prototypeTool = indexRows(
      rowsWith({ ...labelItem, proof: { none: "not a product row: a prototype tool or fixture (DC-15)" } }),
    );

    expect(printTicketBody(prototypeTool, "Serves: TH-27\n")).not.toContain("A picture compare");
    expect(printTicketBody(index, "Serves: TH-27\n")).toContain("the prototype agrees: LP-45\n");
  });
});
