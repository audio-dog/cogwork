import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { RowFile } from "./row.ts";

const decode = Schema.decodeUnknownEffect(RowFile, { onExcessProperty: "error" });

const validFile = `[{
  "kind": "feature",
  "id": "TH-27",
  "ticket": 1523,
  "system": "chat",
  "words": "A person renames a thread.",
  "sources": [],
  "answer": "In",
  "bears": [],
  "proof": "scenario"
}]`;

describe("a data file of rows", () => {
  it.effect("decodes a row that has each field of its kind", () =>
    Effect.gen(function* () {
      const rows = yield* decode(validFile);

      assert.deepStrictEqual(
        rows.map(({ id, kind }) => ({ id, kind })),
        [{ id: "TH-27", kind: "feature" }],
      );
    }),
  );

  it.effect.each([
    { name: "an ID that is not in the one format", from: '"id": "TH-27"', to: '"id": "th_27"', field: "id" },
    {
      name: "a proof of none with no reason",
      from: '"proof": "scenario"',
      to: '"proof": { "none": "" }',
      field: "none",
    },
    { name: "a row with no proof", from: ',\n  "proof": "scenario"', to: "", field: "proof" },
    { name: "an answer that the script does not know", from: '"In"', to: '"Maybe"', field: "answer" },
    { name: "a key that the schema does not have", from: '"bears"', to: '"bear"', field: "bear" },
    { name: "a system mark that is not one of the three", from: '"chat"', to: '"S, A"', field: "system" },
  ])("refuses $name", ({ from, to, field }) =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(decode(validFile.replace(from, to)));

      assert.include(error.message, `["${field}"]`);
    }),
  );
});
