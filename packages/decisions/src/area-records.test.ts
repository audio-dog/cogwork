import { describe, expect, it } from "@effect/vitest";

import { type Audit, joinAuditRecords } from "./area.ts";
import { RowId } from "./row.ts";

const item = (words: string, source = "LP-45") => ({
  words,
  source,
  verdict: "not-covered" as const,
  rows: [],
});

const record: Audit = {
  area: "threads",
  round: 1,
  feature: RowId.make("TH-27"),
  read: "3fa9c21b",
  listed: 12,
  covered: 10,
  items: [item("The field takes 64 characters.")],
};

describe("the audit records of one round", () => {
  it("stay two records when only their feature differs", () => {
    const ofTheNextFeature = { ...record, feature: RowId.make("TH-30") };

    expect(joinAuditRecords([record, ofTheNextFeature])).toEqual([record, ofTheNextFeature]);
  });

  it("join with one copy of an item that the two files have", () => {
    const otherSource = item("The field takes 64 characters.", "LP-44");
    const more = { ...record, items: [...record.items, otherSource] };

    expect(joinAuditRecords([record, record])).toEqual([record]);
    expect(joinAuditRecords([record, more])).toEqual([more]);
  });
});
