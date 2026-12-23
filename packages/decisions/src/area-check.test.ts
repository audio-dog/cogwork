import { describe, expect, it } from "@effect/vitest";

import { type AreaEvidence, areaCheckOf, type Stage, stopOf, textReadOf } from "./area-check.ts";
import { planFindings } from "./area-plan.ts";
import { type Area, type Audit, joinAreaRecords, joinAuditRecords } from "./area.ts";
import {
  completeEvidence,
  editItem,
  emptyNameAssumption,
  labelItem,
  nameDecision,
  renameFeature,
  renameLine,
  rows,
} from "./report-fixtures.ts";
import type { Evidence, Ticket } from "./report.ts";
import { Row, RowId } from "./row.ts";

const id = (text: string) => RowId.make(text);

const catalog = "https://github.com/audio-dog/cogwork/blob/main/docs/research/thread-list-catalog.md";

const fromCatalog = <A extends Row>(row: A): A => ({ ...row, sources: [`${catalog}#L12`] });

const replaced = new Map<string, Row>([
  [editItem.id, fromCatalog(editItem)],
  [labelItem.id, fromCatalog(labelItem)],
]);

const areaRows: ReadonlyArray<Row> = rows.map((row) => replaced.get(row.id) ?? row);

const threads: Area = {
  slug: "threads",
  spec: "chat",
  about: "The thread list.",
  features: [id("TH-27"), id("TH-30")],
  rows: [],
  assumptionIds: { prefix: "AS", from: 100, to: 199 },
  reads: [catalog],
  notHere: [],
  toOthers: [],
};

const automation: Area = {
  slug: "automation",
  spec: "workflows",
  about: "The Triggers.",
  features: [id("AU-03")],
  rows: [],
  assumptionIds: { prefix: "AS", from: 200, to: 299 },
  reads: [],
  notHere: [],
  toOthers: [],
};

const textRead = (ofRows: ReadonlyArray<Row>) => textReadOf(completeEvidence(ofRows).index)(renameFeature);

const cleanAudit: Audit = {
  area: "threads",
  round: 1,
  feature: id("TH-27"),
  read: textRead(areaRows),
  listed: 12,
  covered: 12,
  items: [],
};

const missedItem = {
  words: "The field takes 64 characters, and LP-45 names the label only.",
  source: "LP-45",
  verdict: "not-covered" as const,
  rows: [],
};

const withMiss = { ...cleanAudit, covered: 11 };

const draft = (serves: string) => ({
  number: 1,
  draft: "docs/spec/chat/tickets/rename.md",
  open: true,
  body: `**Blocked by:** None\n\n${serves}`,
  mergedPullRequests: [],
});

const withTickets = (evidence: Evidence, tickets: ReadonlyArray<Ticket>) => ({ ...evidence, tickets });

const evidenceOf = (
  ofRows: ReadonlyArray<Row> = areaRows,
  change: Partial<Omit<AreaEvidence, "evidence">> = {},
  tickets: ReadonlyArray<Ticket> = [draft("Serves: TH-27\n")],
) => ({
  evidence: withTickets(completeEvidence(ofRows), tickets),
  areas: [threads, automation],
  audits: [cleanAudit],
  ...change,
});

const withRow = (replacement: Row) => areaRows.map((row) => (row.id === replacement.id ? replacement : row));

const withThreads = (change: Partial<Area>) => ({ areas: [{ ...threads, ...change }, automation] });

const messagesOf = (findings: ReadonlyArray<{ readonly subject: string; readonly message: string }>) =>
  findings.map(({ subject, message }) => `${subject}: ${message}`);

const plan = (areaEvidence: AreaEvidence) => messagesOf(planFindings(areaEvidence));

const threadsIn = (areaEvidence: AreaEvidence) =>
  areaEvidence.areas.find(({ slug }) => slug === "threads") ?? threads;

const check = (areaEvidence: AreaEvidence, stage: Stage = "audit") =>
  areaCheckOf(areaEvidence)(threadsIn(areaEvidence), stage).map(
    ({ group, subject }) => `${group} ${subject}`,
  );

const checkMessages = (areaEvidence: AreaEvidence, stage: Stage = "audit") =>
  messagesOf(areaCheckOf(areaEvidence)(threadsIn(areaEvidence), stage));

describe("the plan of the areas", () => {
  it("has no finding when each feature and each ID range has one area", () => {
    expect(plan(evidenceOf())).toEqual([]);
  });

  it("reports a feature that no area has, and a feature that two areas have", () => {
    const twice = { ...automation, features: [id("AU-03"), id("TH-30")] };

    expect(plan(evidenceOf(areaRows, withThreads({ features: [id("TH-27")] })))).toEqual([
      "TH-30: no area has this feature",
    ]);
    expect(plan(evidenceOf(areaRows, { areas: [threads, twice] }))).toEqual([
      "automation: names TH-30, a feature of the chat spec",
      "TH-30: 2 areas have it: threads, automation",
    ]);
  });

  it("reports an ID that no row has, an ID that is not a feature, and a source that no row has", () => {
    expect(plan(evidenceOf(areaRows, withThreads({ rows: [id("XX-1")] })))).toEqual([
      "threads: names XX-1, and no row has this ID",
    ]);
    expect(plan(evidenceOf(areaRows, withThreads({ features: [...threads.features, id("CM-12")] })))).toEqual(
      ["threads: names CM-12 as a feature, and that row is a decision"],
    );
    expect(plan(evidenceOf(areaRows, withThreads({ reads: [`${catalog}x`] })))).toEqual([
      `threads: reads ${catalog}x, and no row has this source`,
    ]);
  });

  it("reads a record that continues in a second file as one record", () => {
    const more = {
      ...threads,
      features: [],
      reads: [],
      notHere: [{ row: id("WR-12"), reason: "A rule of the Runs page." }],
    };

    expect(joinAreaRecords([threads, more, automation])).toEqual([
      { ...threads, notHere: more.notHere },
      automation,
    ]);
    expect(joinAreaRecords([threads, { ...more, assumptionIds: automation.assumptionIds }])).toHaveLength(2);
  });

  it("reads an audit record that continues in a second file as one record", () => {
    const other = { ...missedItem, words: "Escape keeps the old name." };
    const first = { ...withMiss, items: [missedItem] };
    const more = { ...withMiss, items: [other] };

    expect(joinAuditRecords([first, more, cleanAudit])).toEqual([
      { ...withMiss, items: [missedItem, other] },
      cleanAudit,
    ]);
    expect(joinAuditRecords([first, { ...more, round: 2 }])).toHaveLength(2);
  });

  it("reports two areas with one slug, and an audit record of no area", () => {
    const stray = { ...cleanAudit, area: "thread" };

    expect(plan(evidenceOf(areaRows, { areas: [threads, { ...automation, slug: "threads" }] }))).toContain(
      "threads: 2 records have this slug, and their spec or their IDs differ",
    );
    expect(plan(evidenceOf(areaRows, { audits: [stray] }))).toEqual([
      "thread: an audit record names this area, and no area has this slug",
    ]);
  });

  it("reports two areas that can make one ID, and a range with no ID", () => {
    const sameIds = { ...automation, assumptionIds: { prefix: "AS", from: 199, to: 250 } };
    const noIds = { ...automation, assumptionIds: { prefix: "AS", from: 250, to: 200 } };

    expect(plan(evidenceOf(areaRows, { areas: [threads, sameIds] }))).toEqual([
      "threads: its IDs AS-100 to AS-199 and the IDs AS-199 to AS-250 of automation overlap",
    ]);
    expect(plan(evidenceOf(areaRows, { areas: [threads, noIds] }))).toEqual([
      "automation: its IDs AS-250 to AS-200 are an empty range",
    ]);
  });

  it("reports a row that no feature lists and that no area has, and a row that two areas have", () => {
    const unlisted = withRow({
      ...renameFeature,
      bears: renameFeature.bears.filter((row) => row !== nameDecision.id),
    });
    const twice = {
      areas: [
        { ...threads, rows: [id("CM-12")] },
        { ...automation, rows: [id("CM-12")] },
      ],
    };

    expect(plan(evidenceOf(unlisted))).toEqual(["CM-12: no feature lists it, and no area has it in `rows`"]);
    expect(plan(evidenceOf(unlisted, withThreads({ rows: [id("CM-12")] })))).toEqual([]);
    expect(plan(evidenceOf(areaRows, twice))).toEqual(["CM-12: 2 areas have it: threads, automation"]);
  });
});

describe("the link stage of an area", () => {
  const listedBy = (feature: string, row: Row) =>
    [...areaRows, row].map((each) =>
      each.id === feature && Row.guards.feature(each) ? { ...each, bears: [...each.bears, row.id] } : each,
    );

  it("has no finding when a feature of the area lists each row of each source that the area reads", () => {
    expect(check(evidenceOf(), "link")).toEqual([]);
  });

  it("reports a row of a source that the area reads when no feature of the area lists it", () => {
    const ofTheRuns = listedBy("AU-03", fromCatalog({ ...nameDecision, id: id("WR-12") }));
    const notHere = [{ row: id("WR-12"), reason: "It is a rule of the Runs page." }];

    expect(checkMessages(evidenceOf(ofTheRuns), "link")).toEqual([
      `WR-12: comes from ${catalog}, which threads reads`,
    ]);
    expect(check(evidenceOf(ofTheRuns, withThreads({ notHere })), "link")).toEqual([]);
  });

  it("accepts a row of a source that the area has in `rows`, or hands to a different area", () => {
    const ofTheRuns = listedBy("AU-03", fromCatalog({ ...nameDecision, id: id("WR-12") }));

    expect(check(evidenceOf(ofTheRuns, withThreads({ rows: [id("WR-12")] })), "link")).toEqual([]);
    expect(
      check(
        evidenceOf(ofTheRuns, withThreads({ toOthers: [{ row: id("WR-12"), feature: id("AU-03") }] })),
        "link",
      ),
    ).toEqual([]);
  });

  it("reports a row that names a feature of the area when that feature does not list it", () => {
    const naming: Row = { ...nameDecision, id: id("GC-7"), words: "TH-27 does not rename the branch." };
    const notHere = [{ row: naming.id, reason: "It is a rule of the branch name." }];

    expect(checkMessages(evidenceOf(listedBy("AU-03", naming)), "link")).toEqual([
      "GC-7: names TH-27, and TH-27 does not list it",
    ]);
    expect(check(evidenceOf(listedBy("AU-03", naming), withThreads({ notHere })), "link")).toEqual([]);
    expect(check(evidenceOf(listedBy("TH-27", naming)), "link")).toEqual([]);
    expect(
      checkMessages(
        evidenceOf(listedBy("AU-03", { ...naming, words: "The branch keeps its name, as in TH-27." })),
        "link",
      ),
    ).toEqual(["GC-7: names TH-27, and TH-27 does not list it"]);
    expect(
      check(
        evidenceOf(listedBy("AU-03", { ...naming, words: "TH-271 and TH-27.1 are not TH-270." })),
        "link",
      ),
    ).toEqual([]);
  });
});

describe("a row that an area gives to a feature of a different area", () => {
  const forTheRuns: Row = { ...nameDecision, id: id("WR-12"), words: "A Run keeps the name of its thread." };
  const toOthers = [{ row: forTheRuns.id, feature: id("AU-03") }];
  const unlisted = [...areaRows, forTheRuns];
  const automationCheck = (areaEvidence: AreaEvidence) =>
    messagesOf(
      areaCheckOf(areaEvidence)(
        areaEvidence.areas.find(({ slug }) => slug === "automation") ?? automation,
        "link",
      ),
    );

  it("is the work of that area, until its feature lists the row", () => {
    const given = evidenceOf(unlisted, withThreads({ rows: [forTheRuns.id], toOthers }));
    const listed = unlisted.map((row) =>
      row.id === "AU-03" && Row.guards.feature(row) ? { ...row, bears: [forTheRuns.id] } : row,
    );

    expect(check(evidenceOf(unlisted, withThreads({ rows: [forTheRuns.id] })), "write")).toEqual([
      "spec WR-12",
      "unlisted WR-12",
    ]);
    expect(check(given, "write")).toEqual([]);
    expect(automationCheck(given)).toEqual([
      "WR-12: threads says that it bears on AU-03, and AU-03 does not list it",
    ]);
    expect(automationCheck(evidenceOf(listed, withThreads({ toOthers })))).toEqual([]);
  });

  it("stays the work of that area when its `notHere` reason does not name the feature", () => {
    const answeredBy = (reason: string) =>
      automationCheck(
        evidenceOf(unlisted, {
          areas: [
            { ...threads, rows: [forTheRuns.id], toOthers },
            { ...automation, notHere: [{ row: forTheRuns.id, reason }] },
          ],
        }),
      );

    expect(answeredBy("It is a rule of the thread list.")).toEqual([
      "WR-12: threads says that it bears on AU-03, and AU-03 does not list it",
    ]);
    expect(answeredBy("Not AU-03: a Trigger gives a Run no name.")).toEqual([]);
    expect(answeredBy("It does not bear on AU-03.")).toEqual([]);
  });

  it("goes back to the area that gave it when the other area does not take it", () => {
    const refused = evidenceOf(unlisted, {
      areas: [
        { ...threads, rows: [forTheRuns.id], toOthers },
        { ...automation, notHere: [{ row: forTheRuns.id, reason: "It does not bear on AU-03." }] },
      ],
    });

    expect(checkMessages(refused, "link")).toEqual([
      "WR-12: automation does not take it for AU-03: place it in threads",
    ]);
  });

  it("names a feature of a different area", () => {
    const toItself = [{ row: forTheRuns.id, feature: id("TH-27") }];

    expect(plan(evidenceOf(unlisted, withThreads({ rows: [forTheRuns.id], toOthers: toItself })))).toEqual([
      "threads: gives WR-12 to TH-27, and that is not a feature of a different area",
    ]);
  });
});

describe("the write stage of an area", () => {
  it("reports a row that a Scenario shows when no line of the feature cites it", () => {
    const shown = withRow({ ...emptyNameAssumption, proof: "scenario" });

    expect(check(evidenceOf(shown), "write")).toEqual(["feature-line AS-01"]);
    expect(check(evidenceOf(shown), "link")).toEqual([]);
  });

  it("asks a line for a row of behaviour that only a rejected assumption names", () => {
    const uncited = withRow({ ...renameLine, cites: [] });
    const coveredBy = (assumption: Partial<typeof emptyNameAssumption>) =>
      uncited.map((row) =>
        row.id === emptyNameAssumption.id
          ? { ...emptyNameAssumption, cites: [editItem.id], ...assumption }
          : row,
      );
    const rejected = { state: "rejected" as const, proof: { none: "rejected by the maintainer" } };

    expect(check(evidenceOf(coveredBy({ proof: "module-test" })), "write")).toEqual([]);
    expect(check(evidenceOf(coveredBy(rejected)), "write")).toEqual([
      "prototype-line LP-44",
      "feature-line LP-44",
    ]);
  });

  it("reports a line with no source, or with a row that its feature does not list", () => {
    const formsOf = (line: Partial<typeof renameLine>) =>
      areaCheckOf(evidenceOf(withRow({ ...renameLine, ...line })))(threads, "write").flatMap(
        ({ group, message }) => (group === "line-form" ? [message] : []),
      );

    expect(formsOf({ cites: [...renameLine.cites, id("R-01")] })).toEqual([
      "cites R-01, and TH-27 does not have it in `bears`",
    ]);
    expect(formsOf({ cites: [], sources: [] })).toEqual(["its `cites` and its `sources` are empty"]);
  });

  it("reports a line with a form that no Scenario runs, and reads no rule into a quoted text", () => {
    const formsOf = (words: string) =>
      areaCheckOf(evidenceOf(withRow({ ...renameLine, words })))(threads, "write").map(
        ({ message }) => message,
      );

    expect(formsOf("The sidebar must show the new name. It does.")).toEqual(['has the word "must"']);
    expect(formsOf("A person renames the thread and the sidebar shows the new name.")).toEqual([
      "has one sentence: a line has a start and a result",
    ]);
    expect(
      formsOf("A person saves an empty name. The field shows an error that says the name is empty."),
    ).toEqual(["describes a text, and does not quote it"]);
    expect(formsOf("A person renames the thread [AS-204]. The sidebar shows the new name.")).toEqual([
      "names a row in brackets: put the row into `cites`",
    ]);
    expect(
      formsOf('A person saves. The field shows "The name must be 64 characters or fewer. Try again."'),
    ).toEqual([]);
  });
});

describe("the audit stage of an area", () => {
  const messages = (audits: ReadonlyArray<Audit>, ofRows = areaRows) =>
    checkMessages(evidenceOf(ofRows, { audits }));
  const fixed = { ...missedItem, resolution: { kind: "fixed" as const, rows: [id("TH-27.1")] } };
  const rejected = { ...missedItem, resolution: { kind: "rejected" as const, reason: "CM-12 cuts it." } };

  it("reports an In feature that no audit round has", () => {
    expect(messages([])).toEqual(["TH-27: no audit round has it"]);
  });

  it("reports an item that the area did not resolve, also below a newer round", () => {
    const unresolved = { ...withMiss, items: [missedItem] };

    expect(messages([{ ...cleanAudit, round: 2 }, unresolved])).toEqual([
      "TH-27: round 1 has an item with no resolution: The field takes 64 characters, and LP-45 names the label only.",
    ]);
  });

  it("asks for a new round after a round with a fix, and not after a round whose items the area rejected", () => {
    expect(messages([{ ...withMiss, items: [fixed] }])).toEqual([
      "TH-27: round 1 had 1 item(s) to fix: a new auditor reads it again",
    ]);
    expect(messages([{ ...withMiss, items: [rejected] }])).toEqual([]);
    expect(
      messages([
        { ...cleanAudit, round: 2 },
        { ...withMiss, items: [fixed] },
      ]),
    ).toEqual([]);
  });

  it("asks for a new round when the text of the feature changed after its last round", () => {
    const moreWords = withRow({ ...renameLine, words: `${renameLine.words} The focus is in the composer.` });
    const changes: ReadonlyArray<Row> = [
      { ...renameLine, sources: [`${catalog}#L41`] },
      { ...emptyNameAssumption, state: "rejected" },
      { ...nameDecision, words: "A thread loses its name when the Harness changes." },
      { ...renameFeature, does: "F2 renames a thread." },
    ];

    expect(messages([cleanAudit], moreWords)).toEqual([
      `TH-27: round 1 read the text ${cleanAudit.read}, and the text is now ${textRead(moreWords)}: a new auditor reads it again`,
    ]);
    expect(changes.map((change) => messages([cleanAudit], withRow(change)).length)).toEqual([1, 1, 1, 1]);
  });

  it("reports a record whose counts cannot be true, two records of one round, and a record of no In feature", () => {
    expect(messages([{ ...cleanAudit, listed: 0, covered: 0 }])).toEqual([
      "TH-27: round 1 lists no behaviour",
    ]);
    expect(messages([{ ...cleanAudit, covered: 13 }])).toEqual([
      "TH-27: round 1 covers more behaviours than it lists",
    ]);
    expect(messages([{ ...cleanAudit, covered: 10 }])).toEqual([
      "TH-27: round 1 has fewer items than behaviours that are not covered",
    ]);
    expect(messages([cleanAudit, { ...withMiss, items: [fixed] }])).toContain(
      "TH-27: 2 records have the round 1",
    );
    expect(messages([cleanAudit, { ...cleanAudit, feature: id("TH-30") }])).toEqual([
      "TH-30: round 1 reads it, and it is not an In feature of threads",
    ]);
  });

  it("names the first stage at which the area stops", () => {
    const stop = (areaEvidence: AreaEvidence) => stopOf(areaCheckOf(areaEvidence), threads)?.stage;

    expect(stop(evidenceOf())).toBeUndefined();
    expect(stop(evidenceOf(areaRows, {}, []))).toBe("tickets");
    expect(stop(evidenceOf(areaRows, { audits: [] }))).toBe("audit");
    expect(stop(evidenceOf(withRow({ ...emptyNameAssumption, proof: "scenario" })))).toBe("write");
  });
});

describe("the tickets stage of an area", () => {
  it("reports each row of the area that no draft ticket serves, and not a row of a different area", () => {
    expect(check(evidenceOf(areaRows, {}, [draft("Serves: TH-27.1\n")]), "tickets")).toEqual([
      "ticket TH-27",
      "ticket CM-12",
      "ticket LP-44",
      "ticket LP-45",
      "ticket AS-01",
    ]);
    expect(check(evidenceOf(), "tickets")).toEqual([]);
  });

  it("reports a draft ticket that names an ID that no row has", () => {
    expect(check(evidenceOf(areaRows, {}, [draft("Serves: TH-27, ZZ-99\n")]), "tickets")).toEqual([
      "ticket-ids docs/spec/chat/tickets/rename.md",
    ]);
  });
});
