import { describe, expect, it } from "@effect/vitest";

import { type AreaEvidence, areaCheckOf, type Stage, stopOf, textReadOf } from "./area-check.ts";
import { planFindings } from "./area-plan.ts";
import { type Area, type Audit, type Root, sourceFilesOf } from "./area.ts";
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
import { type Row, RowId } from "./row.ts";

const id = (text: string) => RowId.make(text);

const t3code: Root = {
  name: "t3code",
  url: "https://github.com/pingdotgg/t3code/blob/0000000000000000000000000000000000000000/",
  checkout: {
    folder: ".repos/t3code",
    commit: "0000000000000000000000000000000000000000",
    excluded: [{ pattern: "**/*.test.ts", reason: "A test." }],
  },
};
const cogwork: Root = { name: "cogwork", url: "https://github.com/audio-dog/cogwork/blob/main/" };

const sidebar = "apps/web/src/components/Sidebar.tsx";
const composer = "apps/web/src/components/Composer.tsx";
const catalog = "docs/research/thread-list-catalog.md";
const referenceFiles = [sidebar, "apps/web/src/components/Sidebar.test.ts", "root.test.ts"];

const renameReference: Row = {
  kind: "reference-item",
  id: id("RF-TH-1"),
  ticket: 1537,
  system: "chat",
  words: "Enter saves the new name.",
  sources: [`${t3code.url}${sidebar}#L40`],
  proof: { none: "An acceptance line cites it." },
};

const citedLine = { ...renameLine, cites: [...renameLine.cites, renameReference.id] };

const listingFeature = { ...renameFeature, bears: [...renameFeature.bears, renameReference.id] };

const fromCatalog = <A extends Row>(row: A): A => ({ ...row, sources: [`${cogwork.url}${catalog}`] });

const replaced = new Map<string, Row>([
  [renameFeature.id, listingFeature],
  [renameLine.id, citedLine],
  [editItem.id, fromCatalog(editItem)],
  [labelItem.id, fromCatalog(labelItem)],
]);

const areaRows: ReadonlyArray<Row> = [...rows.map((row) => replaced.get(row.id) ?? row), renameReference];

const threads: Area = {
  slug: "threads",
  spec: "chat",
  about: "The thread list.",
  features: [id("TH-27"), id("TH-30")],
  rows: [],
  referenceIds: { prefix: "RF-TH", from: 1, to: 99 },
  assumptionIds: { prefix: "AS", from: 100, to: 199 },
  reads: [`t3code:${sidebar}`, `cogwork:${catalog}`],
  noRow: [],
  notHere: [],
  handoffs: [],
};

const automation: Area = {
  slug: "automation",
  spec: "workflows",
  about: "The Triggers.",
  features: [id("AU-03")],
  rows: [],
  referenceIds: { prefix: "RF-AU", from: 1, to: 99 },
  assumptionIds: { prefix: "AS", from: 200, to: 299 },
  reads: [],
  noRow: [],
  notHere: [],
  handoffs: [],
};

const textRead = (ofRows: ReadonlyArray<Row>) => textReadOf(completeEvidence(ofRows).index)(listingFeature);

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
  words: "Escape leaves the edit and keeps the old name.",
  source: `${sidebar}#L52`,
  verdict: "not-covered" as const,
  rows: [],
};

const withMiss = { ...cleanAudit, covered: 11 };

const evidenceOf = (
  ofRows: ReadonlyArray<Row> = areaRows,
  change: Partial<Omit<AreaEvidence, "evidence" | "files">> = {},
  checkedOut: ReadonlyArray<string> = referenceFiles,
) => ({
  evidence: completeEvidence(ofRows),
  areas: [threads, automation],
  audits: [cleanAudit],
  files: sourceFilesOf(
    [
      { root: t3code, files: checkedOut },
      { root: cogwork, files: [] },
    ],
    ofRows,
  ),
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
  it("has no finding when each feature, each reference file and each ID range has one area", () => {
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

  it("reports an ID that no row has, and an ID that is not a feature where a feature goes", () => {
    const handoffs = [{ row: id("RF-TH-1"), to: id("CM-12") }];

    expect(plan(evidenceOf(areaRows, withThreads({ rows: [id("XX-1")] })))).toEqual([
      "threads: names XX-1, and no row has this ID",
    ]);
    expect(plan(evidenceOf(areaRows, withThreads({ handoffs })))).toEqual([
      "threads: hands a row to CM-12, and that row is a decision",
    ]);
  });

  it("reports two areas with one slug, and an audit record of no area", () => {
    const stray = { ...cleanAudit, area: "thread" };

    expect(plan(evidenceOf(areaRows, { areas: [threads, { ...automation, slug: "threads" }] }))).toContain(
      "threads: 2 areas have this slug",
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

  it("reports a reference file that no area reads, and not a file that a pattern excludes", () => {
    expect(plan(evidenceOf(areaRows, withThreads({ reads: [`cogwork:${catalog}`] })))).toEqual([
      `t3code:${sidebar}: no area reads it, and no pattern excludes it`,
    ]);
  });

  it("reports a reference file that two areas read", () => {
    const alsoReads = { ...automation, reads: ["t3code:apps/**/*.tsx"] };

    expect(plan(evidenceOf(areaRows, { areas: [threads, alsoReads] }))).toEqual([
      `t3code:${sidebar}: 2 areas have it: threads, automation`,
    ]);
  });

  it("reports a file that a checkout does not have, and not a file of a root with no checkout", () => {
    const reads = [...threads.reads, "t3code:apps/web/src/components/Sidebarr.tsx", "cogwork:docs/notes.md"];
    const noRow = [{ file: "cogwork:docs/notes.md", reason: "Notes of a meeting." }];

    expect(plan(evidenceOf(areaRows, withThreads({ reads, noRow })))).toEqual([
      "threads: reads t3code:apps/web/src/components/Sidebarr.tsx, and no file has this path",
    ]);
  });

  it("reports a row that no feature lists and that no area has, and a row that two areas have", () => {
    const unlisted = withRow({
      ...listingFeature,
      bears: listingFeature.bears.filter((row) => row !== nameDecision.id),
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

describe("the enumerate stage of an area", () => {
  it("has no finding when each file that the area reads gives a row that a feature of the area lists", () => {
    expect(check(evidenceOf(), "enumerate")).toEqual([]);
  });

  it("reports a file that the area reads with no row from it, until `noRow` gives a reason", () => {
    const reads = [...threads.reads, `t3code:${composer}`];
    const noRow = [{ file: `t3code:${composer}`, reason: "The composer has no control of a thread." }];
    const withComposer = (change: Partial<Area>) =>
      evidenceOf(areaRows, withThreads({ reads, ...change }), [...referenceFiles, composer]);

    expect(check(withComposer({}), "enumerate")).toEqual([`area-source t3code:${composer}`]);
    expect(check(withComposer({ noRow }), "enumerate")).toEqual([]);
  });

  it("reports a row from a file that the area reads when no feature of the area lists it", () => {
    const fromTheCatalog: Row = fromCatalog({ ...nameDecision, id: id("WR-12") });
    const listedElsewhere = [...areaRows, fromTheCatalog].map((row) =>
      row.id === "AU-03" && row.kind === "feature" ? { ...row, bears: [fromTheCatalog.id] } : row,
    );
    const notHere = [{ row: fromTheCatalog.id, reason: "It is a rule of the Runs page." }];

    expect(check(evidenceOf(listedElsewhere), "enumerate")).toEqual(["area-row WR-12"]);
    expect(check(evidenceOf(listedElsewhere, withThreads({ notHere })), "enumerate")).toEqual([]);
  });

  it("reports a reference row of the area with no link to a line of a file that the area reads", () => {
    const messages = (sources: ReadonlyArray<string>) =>
      checkMessages(evidenceOf(withRow({ ...renameReference, sources })), "enumerate");
    const unread = "RF-TH-1: has no source that is a line of a file that threads reads";

    expect(messages([`${t3code.url}${sidebar}`])).toContain(unread);
    expect(messages([`${t3code.url}apps/web/src/components/Sidebar.test.ts#L3`])).toContain(unread);
    expect(messages([`${t3code.url.replace("0000", "1111")}${sidebar}#L40`])).toContain(unread);
    expect(messages([`${t3code.url}${sidebar}#L40`])).toEqual([]);
  });

  it("gives a row that the area hands off to the area of its feature", () => {
    const forAutomation: Row = { ...renameReference, id: id("RF-TH-2") };
    const handoffs = [{ row: forAutomation.id, to: id("AU-03") }];
    const handed = evidenceOf([...areaRows, forAutomation], withThreads({ handoffs }));
    const automationCheck = areaCheckOf(handed)(automation, "enumerate").map(
      ({ group, subject }) => `${group} ${subject}`,
    );

    expect(check(evidenceOf([...areaRows, forAutomation]), "enumerate")).toEqual(["area-row RF-TH-2"]);
    expect(check(handed, "write")).toEqual([]);
    expect(automationCheck).toEqual(["area-row RF-TH-2"]);
  });
});

describe("the write stage of an area", () => {
  it("reports a row that a Scenario shows when no line of the feature cites it", () => {
    const shown = withRow({ ...emptyNameAssumption, proof: "scenario" });

    expect(check(evidenceOf(shown), "write")).toEqual(["feature-line AS-01"]);
    expect(check(evidenceOf(shown), "enumerate")).toEqual([]);
  });

  it("asks no line for a reference row that names a proof of its own", () => {
    const uncited = withRow({ ...renameLine, cites: [editItem.id] });
    const withItsOwnProof = uncited.map((row) =>
      row.id === renameReference.id ? { ...renameReference, proof: "module-test" as const } : row,
    );

    expect(check(evidenceOf(uncited), "write")).toEqual(["prototype-line RF-TH-1", "feature-line RF-TH-1"]);
    expect(check(evidenceOf(withItsOwnProof), "write")).toEqual([]);
  });

  it("asks a line for a row that only a rejected assumption names", () => {
    const uncited = withRow({ ...renameLine, cites: [editItem.id] });
    const coveredBy = (assumption: Partial<typeof emptyNameAssumption>) =>
      uncited.map((row) =>
        row.id === emptyNameAssumption.id
          ? { ...emptyNameAssumption, cites: [renameReference.id], ...assumption }
          : row,
      );
    const rejected = { state: "rejected" as const, proof: { none: "rejected by the maintainer" } };

    expect(check(evidenceOf(coveredBy({ proof: "module-test" })), "write")).toEqual([]);
    expect(check(evidenceOf(coveredBy(rejected)), "write")).toEqual([
      "prototype-line RF-TH-1",
      "feature-line RF-TH-1",
    ]);
  });

  it("reports a line with no source, or with a row that its feature does not list", () => {
    const formsOf = (line: Partial<typeof renameLine>) =>
      areaCheckOf(evidenceOf(withRow({ ...citedLine, ...line })))(threads, "write").flatMap(
        ({ group, message }) => (group === "line-form" ? [message] : []),
      );

    expect(formsOf({ cites: [...citedLine.cites, id("R-01")] })).toEqual([
      "cites R-01, and TH-27 does not have it in `bears`",
    ]);
    expect(formsOf({ cites: [], sources: [] })).toEqual(["its `cites` and its `sources` are empty"]);
  });

  it("reports a line with a form that no Scenario runs, and reads no rule into a quoted text", () => {
    const formsOf = (words: string) =>
      areaCheckOf(evidenceOf(withRow({ ...citedLine, words })))(threads, "write").map(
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
      "TH-27: round 1 has an item with no resolution: Escape leaves the edit and keeps the old name.",
    ]);
  });

  it("asks for a new round after a round with a fix, and not after a round whose items the area rejected", () => {
    expect(messages([{ ...withMiss, items: [fixed] }])).toEqual([
      "TH-27: round 1 had 1 item(s) to fix: a new auditor reads the feature again",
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
    const moreWords = withRow({ ...citedLine, words: `${citedLine.words} The focus is in the composer.` });
    const changes: ReadonlyArray<Row> = [
      { ...citedLine, sources: [`${t3code.url}${sidebar}#L41`] },
      { ...renameReference, sources: [`${t3code.url}${sidebar}#L41`] },
      { ...emptyNameAssumption, state: "rejected" },
      { ...nameDecision, words: "A thread loses its name when the Harness changes." },
    ];

    expect(messages([cleanAudit], moreWords)).toEqual([
      `TH-27: round 1 read the text ${cleanAudit.read}, and the text is now ${textRead(moreWords)}: a new auditor reads the feature again`,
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
    expect(stop(evidenceOf(areaRows, { audits: [] }))).toBe("audit");
    expect(stop(evidenceOf(withRow({ ...emptyNameAssumption, proof: "scenario" })))).toBe("write");
  });
});
