import { describe, expect, it } from "@effect/vitest";

import { namedInOtherTickets, printTicketBody, servedIds } from "./printed-view.ts";
import {
  chatSpecPath,
  chatSpecTemplate,
  labelItem,
  nameDecision,
  pinFeature,
  printChatSpec,
  printedSpecFiles,
  renameFeature,
  renameLine,
  rows,
  rowsWith,
  triggerFeature,
  uiRule,
} from "./report-fixtures.ts";
import { indexRows } from "./row-index.ts";
import { RowId } from "./row.ts";

const index = indexRows(rows);

describe("the printed view of a spec file", () => {
  it("changes nothing in a second run", () => {
    const printed = printChatSpec(index, chatSpecTemplate);

    expect(printChatSpec(index, printed)).toBe(printed);
  });

  it("keeps the text outside the marks and replaces the text between them", () => {
    const printed = printChatSpec(index, chatSpecTemplate);
    const changed = indexRows(rowsWith({ ...pinFeature, words: "A person pins a thread to the top." }));
    const after = printChatSpec(changed, printed);

    expect(after).toContain("# Threads\n");
    expect(after).toContain("## Journeys and rules\n");
    expect(after).toContain("A person pins a thread to the top.");
    expect(after).not.toContain("A person pins a thread. ·");
  });

  it("prints a feature with its acceptance lines and the rows that bear on it", () => {
    const [, features] = printChatSpec(index, chatSpecTemplate).split("<!-- decisions:");

    expect(features).toContain("**TH-27.1** (acceptance line, chat only, proof: scenario)");
    expect(features).toContain("**CM-12** (decision, shared, proof: module-test)");
    expect(features).toContain("Reason: The name belongs to the thread.");
  });
});

describe("a row that a `rows` part of the spec names", () => {
  const rowsFile = "docs/spec/chat/threads-2.md";
  const rowsPart = "<!-- decisions:rows CM-12, TH-27.1 -->\n<!-- decisions:end -->\n";
  const textOf = (files: ReturnType<typeof printedSpecFiles>, path: string) =>
    files.find((file) => file.path === path)?.text;

  it("has its words in that part, and under a feature one line for the file with each ID", () => {
    const printed = printedSpecFiles(index, [
      { spec: "chat", path: chatSpecPath, text: chatSpecTemplate },
      { spec: "chat", path: rowsFile, text: rowsPart },
    ]);

    expect(textOf(printed, chatSpecPath)).toContain("    - In [threads-2.md](threads-2.md): TH-27.1\n");
    expect(textOf(printed, chatSpecPath)).toContain("    - In [threads-2.md](threads-2.md): CM-12\n");
    expect(textOf(printed, chatSpecPath)).not.toContain("Reason: The name belongs to the thread.");
    expect(textOf(printed, rowsFile)).toContain("Reason: The name belongs to the thread.");
    expect(textOf(printed, rowsFile)).toContain("**TH-27.1** (acceptance line,");
    expect(printedSpecFiles(index, printed)).toEqual(printed);
  });

  it("keeps its words under a feature of a different spec", () => {
    const printed = printedSpecFiles(index, [
      { spec: "chat", path: chatSpecPath, text: chatSpecTemplate },
      { spec: "workflows", path: "docs/spec/workflows/rows.md", text: rowsPart },
    ]);

    expect(textOf(printed, chatSpecPath)).toContain("Reason: The name belongs to the thread.");
  });
});

describe("a mark that is not correct", () => {
  it("keeps the prose after a mark with no end mark", () => {
    const text =
      "<!-- decisions:features TH-27 -->\n\nProse.\n\n<!-- decisions:rows R-01 -->\n<!-- decisions:end -->\n";
    const printed = printChatSpec(index, text);

    expect(printed).toContain("<!-- decisions:features TH-27 -->\n\nProse.\n");
    expect(printed).toContain("**R-01** (rule,");
  });

  it("changes nothing in a second run when the words of a row hold a mark", () => {
    const withMark = indexRows(
      rowsWith({ ...nameDecision, words: "Use <!-- decisions:end --> as the end." }),
    );
    const printed = printChatSpec(withMark, chatSpecTemplate);

    expect(printChatSpec(withMark, printed)).toBe(printed);
  });

  it("changes nothing in a second run for a ticket with a `serves` mark and no end mark", () => {
    const printed = printTicketBody(index, "Serves: TH-27\n\n<!-- decisions:serves -->\n");

    expect(printTicketBody(index, printed)).toBe(printed);
  });
});

describe("the `Serves:` line", () => {
  it.each([
    { name: "a plain line", body: "Serves: TH-27, CM-12", ids: ["TH-27", "CM-12"] },
    { name: "bold text", body: "**Serves:** TH-27", ids: ["TH-27"] },
    { name: "a list item with code marks", body: "- Serves: `TH-27`, `CM-12`.", ids: ["TH-27", "CM-12"] },
    { name: "a small letter and a space", body: "  serves : TH-27", ids: ["TH-27"] },
    { name: "two lines", body: "Serves: TH-27\n\nServes: CM-12", ids: ["TH-27", "CM-12"] },
    { name: "a line with no ID", body: "Serves:", ids: [] },
  ])("reads $name", ({ body, ids }) => {
    expect(servedIds(body)).toEqual(ids);
  });

  it.each([
    { name: "a line in a code fence", body: "Example:\n\n```md\nServes: TH-27\n```\n" },
    { name: "the word in a sentence", body: "A ticket names its rows: `Serves: TH-27`." },
  ])("does not read $name", ({ body }) => {
    expect(servedIds(body)).toBeUndefined();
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

  it("writes what t3code does and its files under a feature that has them", () => {
    const withReference = indexRows(
      rowsWith({ ...renameFeature, does: "F2 renames a thread.", files: ["apps/web/src/Sidebar.tsx"] }),
    );
    const printed = printTicketBody(withReference, body);

    expect(printed).toContain("  - In t3code: F2 renames a thread.");
    expect(printed).toContain("    - `.repos/t3code/apps/web/src/Sidebar.tsx`");
    expect(printTicketBody(index, body)).not.toContain("In t3code");
  });

  it("names the feature and its files in a ticket that builds a part of the feature", () => {
    const withReference = indexRows(
      rowsWith({ ...renameFeature, does: "F2 renames a thread.", files: ["apps/web/src/Sidebar.tsx"] }),
    );
    const printed = printTicketBody(withReference, "Serves: TH-27.1\n");

    expect(printed).toContain("- A part of **TH-27** (feature,");
    expect(printed).toContain("    - `.repos/t3code/apps/web/src/Sidebar.tsx`");
    expect(printed).not.toContain("Rows that bear on it");
  });

  it("prints into a ticket for a part of a feature each line of a different ticket that cites a row of this ticket", () => {
    const stopLine = { ...renameLine, id: RowId.make("TH-27.2"), words: "Escape stops the edit." };
    const farLine = { ...renameLine, id: RowId.make("TH-27.3"), words: "The name is kept.", cites: [] };
    const withLines = indexRows([...rows, stopLine, farLine]);
    const tickets = [
      { label: "#20", body: "Serves: TH-27.1\n" },
      { label: "#21", body: "Serves: TH-27.2, TH-27.3\n" },
    ];
    const printed = printTicketBody(withLines, tickets[0]?.body ?? "", namedInOtherTickets(tickets)("#20"));

    expect(printed).toContain("    - In #21\n      - **TH-27.2** Escape stops the edit.\n");
    expect(printed).not.toContain("**TH-27.3**");
    expect(printTicketBody(withLines, "Serves: TH-27.1\n")).toContain("    - In no other ticket\n");
    expect(printTicketBody(withLines, body)).not.toContain("does nothing at a click");
  });

  it("owes no picture compare and gets no rule for a screen when the body has the line `Screen: none`", () => {
    const forScreens = indexRows(rowsWith({ ...uiRule, when: "prototype-item" }));
    const printed = printTicketBody(forScreens, `Screen: none\n\n${body}`);

    expect(printed).not.toContain("A picture compare of the built screen");
    expect(printed).not.toContain("**R-01**");
    expect(printed).toContain("- A test of a module names the row: CM-12\n");
  });

  it("points to the ticket that names a line or a row of the feature, and does not print it again", () => {
    const tickets = [
      { label: "#20", body: "Serves: TH-27.1, LP-44\n" },
      { label: "#21", body },
    ];
    const printed = printTicketBody(index, body, namedInOtherTickets(tickets)("#21"));

    expect(printed).toContain("    - In #20: TH-27.1");
    expect(printed).toContain("    - In #20: LP-44");
    expect(printed).not.toContain("**TH-27.1** (acceptance line");
    expect(printed).toContain("**LP-45** (prototype item");
    expect(printTicketBody(index, tickets[0]?.body ?? "", namedInOtherTickets(tickets)("#20"))).toContain(
      "**TH-27.1** (acceptance line",
    );
  });

  it("names the other features of a shared file and of a shared row, and does not name its own", () => {
    const shared = indexRows(
      rowsWith(
        { ...renameFeature, files: ["apps/web/src/Sidebar.tsx", "apps/web/src/rename.ts"] },
        { ...pinFeature, bears: [nameDecision.id], files: ["apps/web/src/Sidebar.tsx"] },
      ),
    );
    const printed = printTicketBody(shared, body);

    expect(printed).toContain("    - `.repos/t3code/apps/web/src/Sidebar.tsx` · Also of TH-30");
    expect(printed).toContain("    - `.repos/t3code/apps/web/src/rename.ts`\n");
    expect(printed).toContain(
      "Sources: [1](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) · Also of TH-30\n",
    );
    expect(printed).toContain("- **TH-30** (Later) A person pins a thread.");
    expect(printTicketBody(shared, "Serves: TH-27.1, CM-12\n")).toContain("- **TH-30** (Later)");
    expect(printTicketBody(index, body)).not.toContain("Also of");
    expect(printChatSpec(shared, chatSpecTemplate)).not.toContain("Also of");
  });

  it("gives only the count for a file that more than six other features have, and does not list them", () => {
    const others = ["TH-31", "TH-32", "TH-33", "TH-34", "TH-35", "TH-36", "TH-37"].map((id) => ({
      ...pinFeature,
      id: RowId.make(id),
      files: ["docs/user/thread-sidebar.md"],
    }));
    const shared = indexRows([
      ...rowsWith({ ...renameFeature, files: ["docs/user/thread-sidebar.md"] }),
      ...others,
    ]);
    const printed = printTicketBody(shared, body);

    expect(printed).toContain("`.repos/t3code/docs/user/thread-sidebar.md` · Also of 7 other features\n");
    expect(printed).not.toContain("- **TH-31** (Later)");
    expect(printed).toContain("Build from it only what the lines and the rows of this ticket need.");
  });

  it("names up to six other features of a row, and gives the count above six", () => {
    const listing = (count: number) =>
      Array.from({ length: count }, (_, position) => ({
        ...pinFeature,
        id: RowId.make(`TH-${40 + position}`),
        bears: [nameDecision.id],
      }));
    const sixOthers = printTicketBody(indexRows([...rows, ...listing(6)]), body);
    const sevenOthers = printTicketBody(indexRows([...rows, ...listing(7)]), body);

    expect(sixOthers).toContain(" · Also of TH-40, TH-41, TH-42, TH-43, TH-44, TH-45\n");
    expect(sixOthers).toContain("- **TH-45** (Later)");
    expect(sevenOthers).toContain(" · Also of 7 other features\n");
    expect(sevenOthers).not.toContain("- **TH-45** (Later)");
  });

  it("lists the proof that the ticket owes by its kind, with the picture compares", () => {
    const printed = printTicketBody(index, body);

    expect(printed).toContain("- A Scenario has the row as a tag or as a step: TH-27, TH-27.1\n");
    expect(printed).toContain("- A test of a module names the row: CM-12\n");
    expect(printed).toContain("- A picture compare of the built screen and the prototype agrees: LP-45\n");
  });

  it("says for a picture compare of a row that a second ticket builds a part of that the last ticket writes the result", () => {
    const withABuiltTwin = indexRows(rowsWith({ ...triggerFeature, bears: [labelItem.id] }));
    const withALaterTwin = indexRows(rowsWith({ ...pinFeature, bears: [labelItem.id] }));
    const remark = "the ticket that builds the last part writes the result: LP-45\n";
    const parts = [
      { label: "#20", body: "Serves: TH-27.1, LP-45\n" },
      { label: "#21", body: "Serves: TH-27, LP-45\n" },
    ];

    expect(printTicketBody(withABuiltTwin, body)).toContain(remark);
    expect(printTicketBody(withALaterTwin, body)).toContain("the prototype agrees: LP-45\n");
    expect(printTicketBody(withABuiltTwin, "Serves: LP-45\n")).toContain("the prototype agrees: LP-45\n");
    expect(printTicketBody(index, parts[0]?.body ?? "", namedInOtherTickets(parts)("#20"))).toContain(remark);
    expect(printTicketBody(index, parts[1]?.body ?? "", namedInOtherTickets(parts)("#21"))).toContain(remark);
  });

  it("does not list the proof of a row that a different ticket names", () => {
    const tickets = [
      { label: "#20", body: "Serves: TH-27.1, LP-45\n" },
      { label: "#21", body },
    ];
    const printed = printTicketBody(index, body, namedInOtherTickets(tickets)("#21"));

    expect(printed).toContain("- A Scenario has the row as a tag or as a step: TH-27\n");
    expect(printed).not.toContain("A picture compare of the built screen");
  });

  it("prints a rule that a feature lists only in the tickets of that feature", () => {
    const listed = indexRows(rowsWith({ ...pinFeature, bears: [uiRule.id] }));

    expect(printTicketBody(listed, body)).not.toContain("**R-01** (rule,");
    expect(printTicketBody(listed, "Serves: TH-30\n")).toContain("    - **R-01** (rule,");
  });

  it("prints into a ticket for a part of a feature the rules of the feature and the rows that its lines cite", () => {
    const listed = indexRows(rowsWith({ ...renameFeature, bears: [...renameFeature.bears, uiRule.id] }));
    const printed = printTicketBody(listed, "Serves: TH-27.1\n");

    expect(printed).toContain("- **R-01** (rule,");
    expect(printed).toContain("- Rows that the lines of this ticket cite\n  - **LP-44** (prototype item");
    expect(printTicketBody(listed, "Serves: TH-27.1, LP-44\n")).not.toContain("Rows that the lines");
  });

  it("does not give a ticket for a journey the proof of the features of the journey", () => {
    expect(printTicketBody(index, "Serves: JO-01\n")).toContain(
      "- A Scenario has the row as a tag or as a step: JO-01\n",
    );
  });

  it("prints a rule for one kind of ticket only into a ticket that has a row of that kind", () => {
    const forScreens = indexRows(rowsWith({ ...uiRule, when: "prototype-item" }));
    const forHarnessCases = indexRows(rowsWith({ ...uiRule, when: "harness-case" }));
    const forModuleTests = indexRows(rowsWith({ ...uiRule, when: "module-test" }));

    expect(printTicketBody(forScreens, body)).toContain("- **R-01** (rule, for a ticket with a row of");
    expect(printTicketBody(forScreens, "Serves: AU-03\n")).not.toContain("**R-01**");
    expect(printTicketBody(forHarnessCases, body)).not.toContain("**R-01**");
    expect(printTicketBody(forModuleTests, "Serves: CM-12\n")).toContain("- **R-01** (rule,");
  });

  it("prints a rule for a ticket of a feature into a ticket for a part of a feature, and not into a ticket of rows", () => {
    const forFeatures = indexRows(rowsWith({ ...uiRule, when: "feature" }));

    expect(printTicketBody(forFeatures, "Serves: TH-27.1\n")).toContain("- **R-01** (rule,");
    expect(printTicketBody(forFeatures, body)).toContain("- **R-01** (rule,");
    expect(printTicketBody(forFeatures, "Serves: CM-12\n")).not.toContain("**R-01**");
    expect(printTicketBody(forFeatures, "Serves: JO-01\n")).not.toContain("**R-01**");
  });

  it("prints such a rule when the ticket has the row only because a line cites it, or when a feature lists the rule", () => {
    const forScreens = { ...uiRule, when: "prototype-item" as const };
    const listed = indexRows(rowsWith(forScreens, { ...pinFeature, bears: [uiRule.id] }));

    expect(printTicketBody(indexRows(rowsWith(forScreens)), "Serves: TH-27.1\n")).toContain(
      "- **R-01** (rule,",
    );
    expect(printTicketBody(listed, body)).toContain("- **R-01** (rule,");
    expect(printTicketBody(listed, "Serves: AU-03\n")).not.toContain("- **R-01** (rule,");
  });

  it("puts the rows between marks that stop the formatter, and no mark into a part with no row", () => {
    const printed = printTicketBody(index, body);

    expect(printed).toContain(
      "Do not edit it. -->\n<!-- prettier-ignore-start -->\nProof that this ticket owes",
    );
    expect(printed).toContain("\n<!-- prettier-ignore-end -->\n<!-- decisions:end -->");
    expect(printChatSpec(index, "<!-- decisions:rows -->\n<!-- decisions:end -->\n")).not.toContain(
      "prettier-ignore",
    );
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
