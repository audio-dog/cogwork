import { describe, expect, it } from "@effect/vitest";

import { areaCheckOf, rowsTextReadOf } from "./area-check.ts";
import type { Area, Audit } from "./area.ts";
import { completeEvidence, nameDecision, rows } from "./report-fixtures.ts";
import { RowId } from "./row.ts";

const scenarioRow = { ...nameDecision, id: RowId.make("SN-1"), words: "A Scenario starts the built app." };

const evidence = completeEvidence([...rows, scenarioRow]);

const proof: Area = {
  slug: "proof",
  spec: "chat",
  about: "The proof of a row.",
  features: [],
  rows: [scenarioRow.id],
  assumptionIds: { prefix: "AS", from: 300, to: 399 },
  reads: [],
  notHere: [],
  toOthers: [],
};

const read = rowsTextReadOf(evidence.index, proof);

const round: Audit = { area: "proof", round: 1, read, listed: 1, covered: 1, items: [] };

const auditMessages = (area: Area, audits: ReadonlyArray<Audit>) =>
  areaCheckOf({ evidence, areas: [area], audits })(area, "audit").flatMap(({ group, subject, message }) =>
    group === "audit" ? [`${subject}: ${message}`] : [],
  );

describe("the audit of an area with no feature", () => {
  it("asks for a round that read the rows of the area", () => {
    expect(auditMessages(proof, [])).toEqual(["proof: no audit round has it"]);
    expect(auditMessages(proof, [round])).toEqual([]);
  });

  it("asks for a new round when the area hands a row to a feature after its last round", () => {
    const handed = { ...proof, toOthers: [{ row: scenarioRow.id, feature: RowId.make("TH-27") }] };

    expect(auditMessages(handed, [round])).toEqual([
      `proof: round 1 read the text ${read}, and the text is now ${rowsTextReadOf(evidence.index, handed)}: a new auditor reads it again`,
    ]);
  });
});
