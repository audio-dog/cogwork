import { describe, expect, it } from "@effect/vitest";

import { areaCheckOf } from "./area-check.ts";
import type { Area } from "./area.ts";
import { completeEvidence, renameLine, rowsWith } from "./report-fixtures.ts";
import { RowId } from "./row.ts";

const threads: Area = {
  slug: "threads",
  spec: "chat",
  about: "The thread list.",
  features: [RowId.make("TH-27"), RowId.make("TH-30")],
  rows: [],
  assumptionIds: { prefix: "AS", from: 100, to: 199 },
  reads: [],
  notHere: [],
  toOthers: [],
};

const formsOf = (words: string) =>
  areaCheckOf({
    evidence: completeEvidence(rowsWith({ ...renameLine, words })),
    areas: [threads],
    audits: [],
  })(threads, "write").flatMap(({ group, message }) => (group === "line-form" ? [message] : []));

describe("the sentences of an acceptance line", () => {
  const oneSentence = ["has one sentence: a line has a start and a result"];

  it("end also at the end mark of a quoted text that ends a sentence", () => {
    expect(formsOf('The notice shows "Saved." The list closes.')).toEqual([]);
    expect(formsOf("The notice shows “Saved!” The list closes.")).toEqual([]);
    expect(formsOf('The notice shows "Saved."')).toEqual(oneSentence);
  });

  it("do not end at the end mark of a quoted text in the middle of a sentence", () => {
    expect(formsOf('The dialog asks "Delete this thread?" and shows two buttons.')).toEqual(oneSentence);
    expect(formsOf('The button "Save." closes the dialog.')).toEqual(oneSentence);
  });
});
