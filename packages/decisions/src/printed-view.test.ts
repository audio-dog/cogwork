import { describe, expect, it } from "@effect/vitest";

import { printSpecFile, printTicketBody } from "./printed-view.ts";
import { chatSpecTemplate, pinFeature, rows, rowsWith } from "./report-fixtures.ts";
import { indexRows } from "./row-index.ts";

const index = indexRows(rows);

describe("the printed view of a spec file", () => {
  it("changes nothing in a second run", () => {
    const printed = printSpecFile(index, chatSpecTemplate);

    expect(printSpecFile(index, printed)).toBe(printed);
  });

  it("keeps the text outside the marks and replaces the text between them", () => {
    const printed = printSpecFile(index, chatSpecTemplate);
    const changed = indexRows(rowsWith({ ...pinFeature, words: "A person pins a thread to the top." }));
    const after = printSpecFile(changed, printed);

    expect(after).toContain("# Threads\n");
    expect(after).toContain("## Journeys and rules\n");
    expect(after).toContain("A person pins a thread to the top.");
    expect(after).not.toContain("A person pins a thread. ·");
  });

  it("prints a feature with its acceptance lines and the rows that bear on it", () => {
    const [, features] = printSpecFile(index, chatSpecTemplate).split("<!-- decisions:");

    expect(features).toContain("**TH-27.1** (acceptance line, chat only, proof: scenario)");
    expect(features).toContain("**CM-12** (decision, shared, proof: module-test)");
    expect(features).toContain("Reason: The name belongs to the thread.");
  });
});

describe("the printed view of a build ticket", () => {
  const body = "Build the rename.\n\nServes: TH-27\n";

  it("adds a part to a body that has a `Serves:` line and no part, and then changes nothing", () => {
    const printed = printTicketBody(index, body);

    expect(printed.startsWith(body)).toBe(true);
    expect(printed).toContain("**TH-27.1**");
    expect(printed).toContain("**R-01** (rule,");
    expect(printTicketBody(index, printed)).toBe(printed);
  });

  it("follows the `Serves:` line when the line changes", () => {
    const printed = printTicketBody(index, body);
    const after = printTicketBody(index, printed.replace("Serves: TH-27", "Serves: AU-03"));

    expect(after).toContain("**AU-03.1**");
    expect(after).not.toContain("**TH-27.1**");
  });

  it("does not change a body with no `Serves:` line", () => {
    expect(printTicketBody(index, "Correct a typo.")).toBe("Correct a typo.");
  });
});
