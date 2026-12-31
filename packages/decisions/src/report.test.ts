import { describe, expect, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";

import {
  chatSpecPath,
  chatSpecTemplate,
  completeEvidence,
  editItem,
  emptyNameAssumption,
  labelItem,
  liveRunEvidence,
  liveRunOn,
  liveRuns,
  nameDecision,
  pictureAgrees,
  pinFeature,
  printChatSpec,
  printedSpecFiles,
  rampRouterPass,
  proofNames,
  renameFeature,
  renameLine,
  rows,
  rowsWith,
  rowsWithout,
  triggerFeature,
  uiRule,
} from "./report-fixtures.ts";
import { type Evidence, reportAll, reportPullRequest, reportSpec, type Ticket } from "./report.ts";
import { RowId } from "./row.ts";

const complete = completeEvidence();

const withChange = (evidence: Evidence, change: Partial<Evidence>): Evidence => ({ ...evidence, ...change });

const withChatSpec = (template: string) =>
  withChange(complete, {
    specFiles: complete.specFiles.map((file) =>
      file.spec === "chat" ? { ...file, text: printChatSpec(complete.index, template) } : file,
    ),
  });

const withTicket = (evidence: Evidence, number: number, change: Partial<Ticket>) =>
  withChange(evidence, {
    tickets: evidence.tickets.map((ticket) => (ticket.number === number ? { ...ticket, ...change } : ticket)),
  });

const groupsFor = (findings: ReturnType<typeof reportAll>, subject: string) =>
  findings.filter((finding) => finding.subject === subject).map(({ group }) => group);

const failedRun = liveRunOn("claude-code", false);

const threeBearingRows = [RowId.make("LP-44"), RowId.make("LP-45"), RowId.make("AS-01")];

describe("a `rows` part in a second file of a spec", () => {
  const withRowsFile = withChange(complete, {
    specFiles: [
      ...complete.specFiles,
      {
        spec: "chat",
        path: "docs/spec/chat/threads-2.md",
        text: "<!-- decisions:rows CM-12 -->\n<!-- decisions:end -->\n",
      },
    ],
  });

  it("makes the file of the feature that lists the row stale, in the report of its spec only", () => {
    expect(groupsFor(reportAll(withRowsFile, liveRunEvidence), chatSpecPath)).toEqual(["view"]);
    expect(groupsFor(reportSpec(withRowsFile, "chat"), chatSpecPath)).toEqual(["view"]);
    expect(groupsFor(reportSpec(withRowsFile, "workflows"), chatSpecPath)).toEqual([]);
  });

  it("has no gap after a print of each file", () => {
    const printed = withChange(withRowsFile, {
      specFiles: printedSpecFiles(withRowsFile.index, withRowsFile.specFiles),
    });

    expect(reportAll(printed, liveRunEvidence)).toEqual([]);
  });
});

describe("the report of all rows", () => {
  it("has no gap when each row is at the end of its chain [DC-01]", () => {
    expect(reportAll(complete, liveRunEvidence)).toEqual([]);
  });

  it.each([
    {
      name: "an In feature that no features part names",
      evidence: withChatSpec(chatSpecTemplate.replace("features TH-27", "features")),
      subject: "TH-27",
      groups: ["spec"],
    },
    {
      name: "an In feature that is in the out-of-scope part",
      evidence: withChatSpec(
        chatSpecTemplate.replace("features TH-27", "features").replace("TH-30", "TH-30, TH-27"),
      ),
      subject: "TH-27",
      groups: ["spec"],
    },
    {
      name: "an In feature with no acceptance line [DC-08]",
      evidence: completeEvidence(rowsWithout(renameLine)),
      subject: "TH-27",
      groups: ["spec"],
    },
    {
      name: "a Later feature that no out-of-scope part names",
      evidence: withChatSpec(chatSpecTemplate.replace("out-of-scope TH-30", "out-of-scope")),
      subject: "TH-30",
      groups: ["spec"],
    },
    {
      name: "an In feature of the automation area that only the chat spec names",
      evidence: withChange(complete, {
        specFiles: withChatSpec(
          chatSpecTemplate.replace("features TH-27", "features TH-27, AU-03"),
        ).specFiles.filter(({ spec }) => spec === "chat"),
      }),
      subject: "AU-03",
      groups: ["spec"],
    },
    {
      name: "a row that no `Serves:` line names",
      evidence: withChange(complete, { tickets: complete.tickets.filter(({ number }) => number !== 14) }),
      subject: "JO-01",
      groups: ["ticket"],
    },
    {
      name: "a row whose ticket has no merged pull request",
      evidence: withTicket(complete, 10, { mergedPullRequests: [] }),
      subject: "CM-12",
      groups: ["merge"],
    },
    {
      name: "a merged row that only a proof of a different kind names",
      evidence: withChange(complete, {
        proofNames: proofNames.map((name) => (name.id === "CM-12" ? { ...name, kind: "scenario" } : name)),
      }),
      subject: "CM-12",
      groups: ["proof"],
    },
    {
      name: "an acceptance line that is a tag of a Scenario and not a step [DC-08]",
      evidence: withChange(complete, {
        proofNames: proofNames.map((name) => (name.id === "TH-27.1" ? { ...name, step: false } : name)),
      }),
      subject: "TH-27.1",
      groups: ["proof"],
    },
    {
      name: "a build ticket that names an ID that no row has",
      evidence: withTicket(complete, 10, { body: "Serves: TH-27, CM-12, ZZ-99\n" }),
      subject: "#10",
      groups: ["ticket-ids"],
    },
    {
      name: "a build ticket that names no ID",
      evidence: withTicket(complete, 14, { body: "Serves:\n" }),
      subject: "#14",
      groups: ["ticket-ids"],
    },
    {
      name: "a decision that no feature lists [DC-03]",
      evidence: completeEvidence(rowsWith({ ...renameFeature, bears: threeBearingRows })),
      subject: "CM-12",
      groups: ["spec", "unlisted"],
    },
    {
      name: "a prototype row of behaviour that no acceptance line cites [DC-15]",
      evidence: completeEvidence(rowsWith({ ...renameLine, cites: [] })),
      subject: "LP-44",
      groups: ["prototype-line"],
    },
    {
      name: "a prototype row of words whose picture compare does not agree [DC-15, MA-818]",
      evidence: withChange(complete, { results: [...liveRuns, { ...pictureAgrees, agrees: false }] }),
      subject: "LP-45",
      groups: ["prototype-picture"],
    },
    {
      name: "a journey with a live run that did not pass",
      evidence: withChange(complete, {
        results: [failedRun, ...liveRuns.slice(1), pictureAgrees],
      }),
      subject: "JO-01",
      groups: ["live-run"],
    },
    {
      name: "a spec file that names an ID that no row has",
      evidence: withChatSpec(chatSpecTemplate.replace("rows JO-01", "rows ZZ-99, JO-01")),
      subject: chatSpecPath,
      groups: ["view"],
    },
    {
      name: "an In feature with a proof of none",
      evidence: completeEvidence(rowsWith({ ...renameFeature, proof: { none: "No reason." } })),
      subject: "TH-27",
      groups: ["data"],
    },
    {
      name: "an assumption that is open",
      evidence: completeEvidence(rowsWith({ ...emptyNameAssumption, state: "open" })),
      subject: "AS-01",
      groups: ["assumption"],
    },
    {
      name: "a journey whose features are merged, with no live run on one Harness",
      evidence: withChange(complete, { results: [...liveRuns.slice(0, 2), pictureAgrees] }),
      subject: "JO-01",
      groups: ["live-run"],
    },
    {
      name: "a spec file that was printed before a row changed [DC-02]",
      evidence: withChange(
        completeEvidence(rowsWith({ ...nameDecision, words: "A thread keeps its name." })),
        {
          specFiles: complete.specFiles,
        },
      ),
      subject: chatSpecPath,
      groups: ["view"],
    },
    {
      name: "an open build ticket with no printed part",
      evidence: withTicket(complete, 10, {
        open: true,
        body: "**Blocked by:** None\n\nServes: TH-27, CM-12\n",
      }),
      subject: "#10",
      groups: ["view"],
    },
    {
      name: "a mark with no end mark",
      evidence: withChatSpec(`${chatSpecTemplate}\n<!-- decisions:rows R-01 -->\n`),
      subject: chatSpecPath,
      groups: ["view"],
    },
    {
      name: "two rows with one ID [DC-17]",
      evidence: completeEvidence([...rows, uiRule]),
      subject: "R-01",
      groups: ["data"],
    },
    {
      name: "a feature that lists a row that does not exist",
      evidence: completeEvidence(rowsWith({ ...triggerFeature, bears: [RowId.make("ZZ-99")] })),
      subject: "AU-03",
      groups: ["data"],
    },
    {
      name: "a Later feature that names a proof",
      evidence: completeEvidence(rowsWith({ ...pinFeature, proof: "scenario" })),
      subject: "TH-30",
      groups: ["data", "ticket"],
    },
  ])("shows $name", ({ evidence, subject, groups }) => {
    expect(groupsFor(reportAll(evidence, liveRunEvidence), subject)).toEqual(groups);
  });

  it("takes a row in `bears` of a named feature as served [DC-03]", () => {
    const onlyTheFeature = withTicket(complete, 10, { body: "Serves: TH-27\n" });

    expect(groupsFor(reportAll(onlyTheFeature, liveRunEvidence), "CM-12")).toEqual([]);
  });

  it("shows only the first broken link of a row [DC-01]", () => {
    const nothingBuilt = withChange(complete, { tickets: [], proofNames: [] });

    expect(groupsFor(reportAll(nothingBuilt, liveRunEvidence), "TH-27")).toEqual(["ticket"]);
  });

  it("does not ask for a live run while a feature of the journey is not merged", () => {
    const notMerged = withTicket(withChange(complete, { results: [pictureAgrees] }), 10, {
      mergedPullRequests: [],
    });

    expect(groupsFor(reportAll(notMerged, liveRunEvidence), "JO-01")).toEqual([]);
  });

  it("does not count a pass on a commit that does not hold each merged pull request of a feature [LJ-16]", () => {
    const secondTicket: Ticket = {
      number: 16,
      open: false,
      body: "Serves: TH-27\n",
      mergedPullRequests: [{ number: 17, mergeCommit: "merge-17" }],
    };
    const evidence = withChange(complete, { tickets: [...complete.tickets, secondTicket] });

    expect(groupsFor(reportAll(evidence, liveRunEvidence), "JO-01")).toEqual(["live-run"]);
  });

  it("counts a pass on Ramp Router for Claude Code only until 2027-01-01 [LJ-13]", () => {
    const evidence = withChange(complete, { results: [rampRouterPass, ...liveRuns.slice(1), pictureAgrees] });
    const after = { ...liveRunEvidence, now: DateTime.makeUnsafe("2027-01-01T00:00:00Z") };

    expect(groupsFor(reportAll(evidence, liveRunEvidence), "JO-01")).toEqual([]);
    expect(groupsFor(reportAll(evidence, after), "JO-01")).toEqual(["live-run"]);
  });

  it("names the new ID when a ticket names the old ID of a row [DC-17]", () => {
    const renamed = completeEvidence(rowsWith({ ...nameDecision, formerId: "TE-01" }));
    const findings = reportAll(
      withTicket(renamed, 10, { body: "Serves: TH-27, CM-12, TE-01\n" }),
      liveRunEvidence,
    );

    expect(findings.find(({ subject }) => subject === "#10")?.message).toContain("the old ID of CM-12");
  });
});

describe("the report of one spec", () => {
  const nothingBuilt = withChange(complete, { tickets: [], proofNames: [], results: [] });

  it("has no gap when nothing is built and each row is in the spec", () => {
    expect(reportSpec(nothingBuilt, "chat")).toEqual([]);
    expect(reportSpec(nothingBuilt, "workflows")).toEqual([]);
  });

  it("shows a feature only in the report of its spec", () => {
    const noAutomation = withChange(nothingBuilt, {
      specFiles: nothingBuilt.specFiles.filter(({ spec }) => spec === "chat"),
    });

    expect(groupsFor(reportSpec(noAutomation, "chat"), "AU-03")).toEqual([]);
    expect(groupsFor(reportSpec(noAutomation, "workflows"), "AU-03")).toEqual(["spec"]);
  });

  it("asks no line and no picture compare for a prototype row that a later row replaced", () => {
    const replaced = completeEvidence(
      rowsWith({ ...renameLine, cites: [] }).map((row) =>
        row.id === editItem.id || row.id === labelItem.id ? { ...row, words: "Replaced by CM-12." } : row,
      ),
    );
    const noPicture = withChange(replaced, { results: liveRuns });

    expect(groupsFor(reportAll(noPicture, liveRunEvidence), "LP-44")).toEqual([]);
    expect(groupsFor(reportAll(noPicture, liveRunEvidence), "LP-45")).toEqual([]);
  });

  it("asks no picture compare for a prototype row that is not a product row", () => {
    const prototypeTool = completeEvidence(
      rows.map((row) =>
        row.id === labelItem.id
          ? { ...row, proof: { none: "not a product row: a prototype tool or fixture (DC-15)" } }
          : row,
      ),
    );
    const noPicture = withChange(prototypeTool, { results: liveRuns });

    expect(groupsFor(reportAll(noPicture, liveRunEvidence), labelItem.id)).not.toContain("prototype-picture");
    expect(
      groupsFor(reportAll(withChange(complete, { results: liveRuns }), liveRunEvidence), labelItem.id),
    ).toContain("prototype-picture");
  });

  it("asks no line for a row of behaviour that an assumption with a module test cites", () => {
    const withoutLine = rowsWith({ ...renameLine, cites: [] });
    const cited = (proof: "module-test" | "scenario") =>
      completeEvidence(
        withoutLine.map((row) =>
          row.id === emptyNameAssumption.id ? { ...emptyNameAssumption, proof, cites: [editItem.id] } : row,
        ),
      );

    expect(groupsFor(reportSpec(cited("module-test"), "chat"), "LP-44")).toEqual([]);
    expect(groupsFor(reportSpec(cited("scenario"), "chat"), "LP-44")).toEqual(["prototype-line"]);
  });

  it("accepts a row that no feature lists when a `rows` part names it", () => {
    const unlisted = completeEvidence(rowsWith({ ...renameFeature, bears: threeBearingRows }));
    const named = printChatSpec(unlisted.index, chatSpecTemplate.replace("rows JO-01", "rows CM-12, JO-01"));
    const placed = withChange(unlisted, {
      specFiles: unlisted.specFiles.map((file) => (file.spec === "chat" ? { ...file, text: named } : file)),
    });

    expect(groupsFor(reportSpec(placed, "chat"), "CM-12")).toEqual([]);
    expect(groupsFor(reportSpec(placed, "workflows"), "CM-12")).toEqual([]);
  });

  it("shows a row that no feature lists in the report of each spec", () => {
    const unlisted = completeEvidence(rowsWith({ ...renameFeature, bears: threeBearingRows }));

    expect(groupsFor(reportSpec(unlisted, "chat"), "CM-12")).toEqual(["spec", "unlisted"]);
    expect(groupsFor(reportSpec(unlisted, "workflows"), "CM-12")).toEqual(["spec", "unlisted"]);
  });
});

describe("the report of one pull request", () => {
  const closing = (closes: ReadonlyArray<Ticket>, body = "") => ({ number: 30, body, closes });
  const closed = complete.tickets.filter(({ number }) => number === 10);

  it("has no gap when each row that the ticket serves has its proof", () => {
    expect(reportPullRequest(complete, closing(closed))).toEqual([]);
  });

  it("shows a file of t3code of a served feature that the body of the pull request does not name", () => {
    const withFiles = completeEvidence(
      rowsWith({ ...renameFeature, files: ["apps/web/src/Sidebar.tsx", "docs/user/thread-sidebar.md"] }),
    );
    const named = "Reference\n\n- `apps/web/src/Sidebar.tsx`: the edit of the title, as it is.\n";
    const ticket = withFiles.tickets.filter(({ number }) => number === 10);

    expect(reportPullRequest(withFiles, closing(ticket, named))).toEqual([
      {
        group: "reference",
        subject: "#30",
        message: "its body does not say what the build took from docs/user/thread-sidebar.md of TH-27",
      },
    ]);
  });

  it("asks for the files of a feature when the ticket builds a part of the feature", () => {
    const withFiles = completeEvidence(rowsWith({ ...renameFeature, files: ["apps/web/src/Sidebar.tsx"] }));
    const part = [{ number: 10, open: false, body: "Serves: TH-27.1\n", mergedPullRequests: [] }];
    const groupsOf = (body: string) =>
      reportPullRequest(withFiles, closing(part, body)).map(({ group }) => group);

    expect(groupsOf("")).toEqual(["reference"]);
    expect(groupsOf("The snapshot apps/web/src/Sidebar.tsx.snap changed.")).toEqual(["reference"]);
    expect(groupsOf("- `apps/web/src/Sidebar.tsx`: the edit, as it is.")).toEqual([]);
    expect(groupsOf("- `.repos/t3code/apps/web/src/Sidebar.tsx`: the edit, as it is.")).toEqual([]);
  });

  it.each([
    { name: "a row of the `Serves:` line with no proof", body: "Serves: TH-27, CM-12\n", id: "CM-12" },
    { name: "a row in `bears` of a served feature with no proof", body: "Serves: TH-27\n", id: "CM-12" },
    { name: "an acceptance line of a served feature with no step", body: "Serves: TH-27\n", id: "TH-27.1" },
  ])("shows $name", ({ body, id }) => {
    const unproven = withChange(complete, { proofNames: proofNames.filter((name) => name.id !== id) });
    const ticket = { number: 10, open: false, body, mergedPullRequests: [] };

    expect(groupsFor(reportPullRequest(unproven, closing([ticket])), id)).toEqual(["proof"]);
  });

  it.each([
    { name: "an open ticket with no printed part", body: "Serves: TH-27\n", group: "view" },
    { name: "a ticket that names an ID that no row has", body: "Serves: ZZ-99\n", group: "ticket-ids" },
  ])("shows $name", ({ body, group }) => {
    const ticket = { number: 10, open: true, body, mergedPullRequests: [] };

    expect(groupsFor(reportPullRequest(complete, closing([ticket])), "#10")).toContain(group);
  });

  it("passes a pull request that closes no build ticket, when rows have gaps", () => {
    const nothingBuilt = withChange(complete, { proofNames: [] });
    const noServesLine = [{ number: 20, open: false, body: "Correct a typo.", mergedPullRequests: [] }];

    expect(reportPullRequest(nothingBuilt, closing(noServesLine))).toEqual([]);
    expect(reportPullRequest(nothingBuilt, closing([]))).toEqual([]);
  });
});
