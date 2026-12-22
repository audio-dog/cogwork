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
const catalog = "docs/research/thread-list-catalog.md";
const composer = "apps/web/src/components/Composer.tsx";
const referenceFiles = [sidebar, "apps/web/src/components/Sidebar.test.ts"];

const renameReference: Row = {
  kind: "reference-item",
  id: id("RF-TH-1"),
  ticket: 1537,
  system: "chat",
  words: "Enter saves the new name.",
  sources: [`${t3code.url}${sidebar}#L40`],
  proof: { none: "An acceptance line must cite it." },
};

const citedLine = { ...renameLine, cites: [...renameLine.cites, renameReference.id] };

const fromCatalog = <A extends Row>(row: A): A => ({ ...row, sources: [`${cogwork.url}${catalog}`] });

const replaced = new Map<string, Row>([
  [renameFeature.id, { ...renameFeature, bears: [...renameFeature.bears, renameReference.id] }],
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
  assumptionIds: { prefix: "AS", from: 1, to: 99 },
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
  assumptionIds: { prefix: "AS", from: 100, to: 199 },
  reads: [],
  noRow: [],
  notHere: [],
  handoffs: [],
};

const textRead = (ofRows: ReadonlyArray<Row>) =>
  textReadOf(completeEvidence(ofRows).index, [threads, automation])({
    ...renameFeature,
    bears: [...renameFeature.bears, renameReference.id],
  });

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

const evidenceOf = (
  ofRows: ReadonlyArray<Row> = areaRows,
  change: Partial<Omit<AreaEvidence, "evidence" | "files">> = {},
  checkedOut: ReadonlyArray<string> = referenceFiles,
): AreaEvidence => ({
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

const plan = (areaEvidence: AreaEvidence) =>
  planFindings(areaEvidence.evidence, areaEvidence.areas, areaEvidence.files).map(
    ({ subject, message }) => `${subject}: ${message}`,
  );

const check = (areaEvidence: AreaEvidence, stage: Stage = "audit") => {
  const area = areaEvidence.areas.find(({ slug }) => slug === "threads") ?? threads;
  return areaCheckOf(areaEvidence)(area, stage).map(({ group, subject }) => `${group} ${subject}`);
};

describe("the plan of the areas", () => {
  it("has no finding when each feature, each reference file and each ID range has one area", () => {
    expect(plan(evidenceOf())).toEqual([]);
  });

  it("reports a feature that no area has, and a feature that two areas have", () => {
    expect(plan(evidenceOf(areaRows, withThreads({ features: [id("TH-27")] })))).toEqual([
      "TH-30: no area has this feature",
    ]);
    expect(
      plan(
        evidenceOf(areaRows, { areas: [threads, { ...automation, features: [id("AU-03"), id("TH-30")] }] }),
      ),
    ).toEqual([
      "automation: names TH-30, a feature of the chat spec",
      "TH-30: 2 areas have it: threads, automation",
    ]);
  });

  it("reports two areas that can make one ID", () => {
    const sameIds = { ...automation, assumptionIds: { prefix: "AS", from: 50, to: 150 } };

    expect(plan(evidenceOf(areaRows, { areas: [threads, sameIds] }))).toEqual([
      "threads: its IDs AS-1 to AS-99 and the IDs AS-50 to AS-150 of automation overlap",
    ]);
  });

  it("reports a reference file that no area reads, and not a file that a pattern excludes", () => {
    expect(plan(evidenceOf(areaRows, withThreads({ reads: [`cogwork:${catalog}`] })))).toEqual([
      `t3code:${sidebar}: no area reads it, and no pattern excludes it`,
    ]);
  });

  it("reports a reference file that two areas read", () => {
    const alsoReads = { ...automation, reads: ["t3code:apps/web/**"] };

    expect(plan(evidenceOf(areaRows, { areas: [threads, alsoReads] }))).toEqual([
      `t3code:${sidebar}: 2 areas have it: threads, automation`,
    ]);
  });

  it("reports a row that no feature lists and that no area has", () => {
    const unlisted = withRow({
      ...renameFeature,
      bears: renameFeature.bears.filter((row) => row !== nameDecision.id),
    });

    expect(plan(evidenceOf(unlisted))).toEqual(["CM-12: no feature lists it, and no area has it in `rows`"]);
    expect(plan(evidenceOf(unlisted, withThreads({ rows: [id("CM-12")] })))).toEqual([]);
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

  it("reports a reference row of the area that no feature of the area lists, until the area hands it off", () => {
    const forAutomation: Row = { ...renameReference, id: id("RF-TH-2") };
    const handoffs = [{ row: forAutomation.id, to: id("AU-03") }];

    expect(check(evidenceOf([...areaRows, forAutomation]), "enumerate")).toContain("area-row RF-TH-2");
    expect(check(evidenceOf([...areaRows, forAutomation], withThreads({ handoffs })), "enumerate")).toEqual(
      [],
    );
  });

  it("reports a row that a different area hands to a feature of the area", () => {
    const handed: Row = { ...renameReference, id: id("RF-AU-1"), sources: [] };
    const fromAutomation = { ...automation, handoffs: [{ row: handed.id, to: id("TH-27") }] };

    expect(
      check(evidenceOf([...areaRows, handed], { areas: [threads, fromAutomation] }), "enumerate"),
    ).toEqual(["area-row RF-AU-1"]);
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

  it("reports a line with no source, with a row that its feature does not list, or with a form that no Scenario runs", () => {
    const formsOf = (line: Partial<typeof renameLine>) =>
      areaCheckOf(evidenceOf(withRow({ ...citedLine, ...line })))(threads, "write").map(
        ({ message }) => message,
      );

    expect(formsOf({ cites: [...citedLine.cites, id("R-01")] })).toEqual([
      "cites R-01, and TH-27 does not have it in `bears`",
    ]);
    expect(formsOf({ words: "The sidebar must show the new name. It does." })).toEqual([
      'has the word "must"',
    ]);
    expect(formsOf({ words: "A person renames the thread and the sidebar shows the new name." })).toEqual([
      "has one sentence: a line has a start and a result",
    ]);
    expect(
      formsOf({
        words: "A person saves an empty name. The field shows an error that says the name is empty.",
      }),
    ).toEqual(["describes a text, and does not quote it"]);
    expect(
      formsOf({ words: "A person renames the thread [AS-204]. The sidebar shows the new name." }),
    ).toEqual(["names a row in brackets: put the row into `cites`"]);
  });
});

describe("the audit stage of an area", () => {
  const messages = (audits: ReadonlyArray<Audit>) =>
    areaCheckOf(evidenceOf(areaRows, { audits }))(threads, "audit").map(
      ({ subject, message }) => `${subject}: ${message}`,
    );
  const fixed = { ...missedItem, resolution: { kind: "fixed" as const, rows: [id("TH-27.1")] } };

  it("reports an In feature that no audit round has", () => {
    expect(messages([])).toEqual(["TH-27: no audit round has it"]);
  });

  it("reports an item that the area did not resolve", () => {
    expect(messages([{ ...cleanAudit, items: [missedItem] }])).toEqual([
      "TH-27: round 1 has an item with no resolution: Escape leaves the edit and keeps the old name.",
    ]);
  });

  it("asks for a new round after a round with a fix, and not after a round whose items the area rejected", () => {
    const rejected = { ...missedItem, resolution: { kind: "rejected" as const, reason: "CM-12 cuts it." } };

    expect(messages([{ ...cleanAudit, items: [fixed] }])).toEqual([
      "TH-27: round 1 had 1 item(s) to fix: a new auditor reads the feature again",
    ]);
    expect(messages([{ ...cleanAudit, items: [rejected] }])).toEqual([]);
    expect(
      messages([
        { ...cleanAudit, items: [fixed] },
        { ...cleanAudit, round: 2 },
      ]),
    ).toEqual([]);
  });

  it("asks for a new round when the text of the feature changed after its last round", () => {
    const changed = withRow({
      ...citedLine,
      words: "A person renames the thread. The title bar shows the new name.",
    });
    const stale = areaCheckOf(evidenceOf(changed))(threads, "audit").map(
      ({ subject, message }) => `${subject}: ${message}`,
    );

    expect(stale).toEqual([
      `TH-27: round 1 read the text ${cleanAudit.read}, and the text is now ${textRead(changed)}: a new auditor reads the feature again`,
    ]);
  });

  it("names the first stage at which the area stops", () => {
    const stop = (areaEvidence: AreaEvidence) => stopOf(areaCheckOf(areaEvidence), threads)?.stage;

    expect(stop(evidenceOf())).toBeUndefined();
    expect(stop(evidenceOf(areaRows, { audits: [] }))).toBe("audit");
    expect(stop(evidenceOf(withRow({ ...emptyNameAssumption, proof: "scenario" })))).toBe("write");
  });
});
