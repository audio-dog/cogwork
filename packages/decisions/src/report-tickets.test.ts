import { describe, expect, it } from "@effect/vitest";

import {
  completeEvidence,
  emptyNameAssumption,
  labelItem,
  nameDecision,
  rowsWith,
} from "./report-fixtures.ts";
import { type Evidence, reportTickets, type Ticket } from "./report.ts";

const complete = completeEvidence();

const withChange = (evidence: Evidence, change: Partial<Evidence>): Evidence => ({ ...evidence, ...change });

describe("the cover of the tickets", () => {
  const draft = (body: string): Ticket => ({
    number: 1,
    draft: "docs/spec/chat/tickets/rename.md",
    open: true,
    body,
    mergedPullRequests: [],
  });
  const withDrafts = (body: string) => withChange(complete, { tickets: [draft(body)] });
  const subjectsOf = (evidence: Evidence, group: string) =>
    reportTickets(evidence).flatMap((finding) => (finding.group === group ? [finding.subject] : []));

  it("asks a ticket for each row that a build makes, also for a row with no proof of its own", () => {
    expect(subjectsOf(withDrafts("Serves: TH-27.1\n"), "ticket")).toEqual([
      "TH-27",
      "AU-03",
      "AU-03.1",
      "CM-12",
      "LP-44",
      "LP-45",
      "AS-01",
      "JO-01",
    ]);
    expect(subjectsOf(withDrafts("Serves: TH-27, AU-03, JO-01\n"), "ticket")).toEqual([]);
  });

  it("asks no ticket for a feature that is not In, a rule, a rejected assumption, or a row that a row replaced", () => {
    const notBuilt = completeEvidence(
      rowsWith({ ...emptyNameAssumption, state: "rejected" }).map((row) =>
        row.id === labelItem.id ? { ...labelItem, words: "Replaced by LP-44." } : row,
      ),
    );

    expect(subjectsOf(withChange(notBuilt, { tickets: [draft("Serves: TH-27.1\n")] }), "ticket")).toEqual([
      "TH-27",
      "AU-03",
      "AU-03.1",
      "CM-12",
      "LP-44",
      "JO-01",
    ]);
  });

  it("names a draft by its file, and shows a body that an issue cannot take", () => {
    const long = completeEvidence(
      rowsWith({ ...nameDecision, words: "A thread keeps its name. ".repeat(3000) }),
    );
    const tooLarge = withChange(long, { tickets: [draft("Serves: TH-27, AU-03, JO-01\n")] });

    expect(subjectsOf(tooLarge, "ticket-size")).toEqual(["docs/spec/chat/tickets/rename.md"]);
    expect(subjectsOf(withDrafts("Serves: TH-27, AU-03, JO-01\n"), "ticket-size")).toEqual([]);
  });

  const draftPath = "docs/spec/chat/tickets/rename.md";

  it.each([
    { name: "a blocker with no `Gives:` text", blockers: "- 04: The thread list", subjects: [draftPath] },
    {
      name: "a heading and a blocker with no text",
      blockers: "- #12",
      heading: "## Blocked by",
      subjects: [draftPath],
    },
    {
      name: "a blocker that says what it gives",
      blockers: "- 04: The thread list. Gives: the rows of the list.",
      subjects: [],
    },
    { name: "no blocker", blockers: "- None (can start immediately)", subjects: [] },
  ])("shows $name", ({ blockers, heading = "**Blocked by:**", subjects }) => {
    const body = `${heading}\n\n${blockers}\n\nServes: TH-27, AU-03, JO-01\n`;

    expect(subjectsOf(withDrafts(body), "ticket-blocker")).toEqual(subjects);
  });
});
