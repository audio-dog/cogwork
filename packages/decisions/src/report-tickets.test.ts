import { describe, expect, it } from "@effect/vitest";

import {
  completeEvidence,
  emptyNameAssumption,
  labelItem,
  liveRunEvidence,
  liveRuns,
  nameDecision,
  pinFeature,
  proofNames,
  renameFeature,
  rowsWith,
} from "./report-fixtures.ts";
import {
  type Evidence,
  printedBodyOf,
  reportAll,
  reportPullRequest,
  reportTickets,
  type Ticket,
} from "./report.ts";

const complete = completeEvidence();

const withChange = (evidence: Evidence, change: Partial<Evidence>) => ({ ...evidence, ...change });

describe("the cover of the tickets", () => {
  const draft = (body: string, open = true) => ({
    number: 1,
    draft: "docs/spec/chat/tickets/rename.md",
    open,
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

  it("asks no ticket for a row with no proof that only a Later feature lists", () => {
    const laterOnly = completeEvidence(
      rowsWith(
        { ...renameFeature, bears: renameFeature.bears.filter((id) => id !== labelItem.id) },
        { ...pinFeature, bears: [labelItem.id] },
      ),
    );
    const noTicket = withChange(laterOnly, { tickets: [draft("Serves: AU-03\n")] });

    expect(subjectsOf(noTicket, "ticket")).not.toContain("LP-45");
    expect(subjectsOf(noTicket, "ticket")).toContain("LP-44");
  });

  it("asks no picture compare for a row of words that only a Later feature lists", () => {
    const laterOnly = completeEvidence(
      rowsWith(
        { ...renameFeature, bears: renameFeature.bears.filter((id) => id !== labelItem.id) },
        { ...pinFeature, bears: [labelItem.id] },
      ),
    );
    const groupsOf = (evidence: Evidence) =>
      reportAll(withChange(evidence, { results: liveRuns }), liveRunEvidence).flatMap(({ group, subject }) =>
        subject === labelItem.id ? [group] : [],
      );

    expect(groupsOf(laterOnly)).toEqual([]);
    expect(groupsOf(complete)).toEqual(["prototype-picture"]);
  });

  it("asks a pull request for no proof of a row that a different ticket names", () => {
    const ticket = (number: number, body: string, open = true): Ticket => ({
      number,
      open,
      body,
      mergedPullRequests: [],
    });
    const last = ticket(21, "Serves: TH-27\n");
    const unproven = (tickets: ReadonlyArray<Ticket>, closes: Ticket) =>
      reportPullRequest(
        withChange(complete, { tickets, proofNames: proofNames.filter(({ id }) => id !== "CM-12") }),
        { number: 30, body: "", closes: [closes] },
      ).flatMap(({ group, subject }) => (group === "proof" ? [subject] : []));
    const other = ticket(20, "Serves: CM-12\n");
    const both = ticket(21, "Serves: TH-27, CM-12\n");

    expect(unproven([other, last], last)).toEqual([]);
    expect(unproven([other, last], other)).toEqual(["CM-12"]);
    expect(unproven([other, both], both)).toEqual(["CM-12"]);
    expect(unproven([ticket(20, "Serves: CM-12\n", false), last], last)).toEqual(["CM-12"]);
  });

  it("does not point to a ticket that was closed with no merged pull request", () => {
    const dropped = { number: 20, open: false, body: "Serves: TH-27.1\n", mergedPullRequests: [] };
    const live = { number: 21, open: true, body: "Serves: TH-27\n", mergedPullRequests: [] };
    const printed = printedBodyOf(complete.index, [dropped, live])(live);

    expect(printed).toContain("**TH-27.1** (acceptance line");
    expect(printedBodyOf(complete.index, [{ ...dropped, open: true }, live])(live)).toContain(
      "In #20: TH-27.1",
    );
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
  const serves = "Serves: TH-27, AU-03, JO-01\n";

  it.each([
    { name: "a blocker with no `Gives:` text", blockers: "**Blocked by:**\n\n- 04: The thread list" },
    { name: "a heading in a different form", blockers: "## Blocked By:\n\n1. #12" },
    { name: "blockers on the line of the label", blockers: "**Blocked by:** #12, #13" },
    {
      name: "a second blocker after an empty line",
      blockers: "**Blocked by:**\n\n- 03: The list. Gives: the rows.\n\n- 04: The menu",
    },
    { name: "a body with no list", blockers: "Build the rename." },
    { name: "a list with no item", blockers: "**Blocked by:**\n" },
  ])("shows $name", ({ blockers }) => {
    expect(subjectsOf(withDrafts(`${blockers}\n\n${serves}`), "ticket-blocker")).toEqual([draftPath]);
  });

  it.each([
    { name: "one line", blockers: "- 04: The thread list. Gives: the rows of the list." },
    { name: "the text on the next line", blockers: "- 04: The thread list.\n  Gives: the rows of the list." },
    {
      name: "the text in a list below the blocker",
      blockers: "- 04: The thread list.\n  - **Gives:** the rows.",
    },
    { name: "line ends of Windows", blockers: "- 04: The thread list.\r\n  Gives: the rows.\r\n- None" },
    { name: "no blocker", blockers: "- none (can start immediately)" },
  ])("accepts a blocker that says what it gives: $name", ({ blockers }) => {
    const body = `**Blocked by:**\n\n${blockers}\n\n${serves}`;

    expect(subjectsOf(withDrafts(body), "ticket-blocker")).toEqual([]);
  });

  it("says if the list of the blockers is absent or empty", () => {
    const messagesOf = (blockers: string) =>
      reportTickets(withDrafts(`${blockers}\n\n${serves}`)).flatMap(({ group, message }) =>
        group === "ticket-blocker" ? [message] : [],
      );

    expect(messagesOf("Build the rename.")).toEqual(["the body has no list `Blocked by`"]);
    expect(messagesOf("**Blocked by:**\n")).toEqual([
      "the list `Blocked by` is empty: write `None` for a ticket with no blocker",
    ]);
  });

  it("does not ask a closed ticket for its blockers", () => {
    const closed = withChange(complete, { tickets: [draft(serves, false)] });

    expect(subjectsOf(closed, "ticket-blocker")).toEqual([]);
  });
});
