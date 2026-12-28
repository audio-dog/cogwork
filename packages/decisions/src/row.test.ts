import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { ResultFile, RowFile, RowId } from "./row.ts";

const decode = Schema.decodeUnknownEffect(RowFile, { onExcessProperty: "error" });
const decodeResults = Schema.decodeUnknownEffect(ResultFile, { onExcessProperty: "error" });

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

const lineFile = `[{
  "kind": "acceptance-line",
  "id": "TH-27.1",
  "ticket": 1523,
  "system": "chat",
  "words": "The sidebar shows the new name.",
  "sources": [],
  "feature": "TH-27",
  "cites": [],
  "proof": "scenario"
}]`;

describe("a data file of rows", () => {
  it.effect("decodes a feature", () =>
    Effect.gen(function* () {
      const rows = yield* decode(validFile);

      assert.deepStrictEqual(
        rows.map(({ id, kind }) => ({ id, kind })),
        [{ id: "TH-27", kind: "feature" }],
      );
    }),
  );

  it.effect("decodes a feature with the answer Out (map) [DC-17]", () =>
    Effect.gen(function* () {
      const rows = yield* decode(validFile.replace('"In"', '"Out (map)"'));

      assert.deepInclude(rows[0], { answer: "Out (map)" });
    }),
  );

  it.effect.each([
    {
      name: "an ID that is not in the one format [DC-17]",
      from: '"id": "TH-27"',
      to: '"id": "th_27"',
      field: "id",
    },
    {
      name: "a proof of none with no reason [DC-07]",
      from: '"proof": "scenario"',
      to: '"proof": { "none": "" }',
      field: "none",
    },
    { name: "a row with no proof [DC-07]", from: ',\n  "proof": "scenario"', to: "", field: "proof" },
    {
      name: "a proof kind that is not one of the five and `none` [DC-07]",
      from: '"proof": "scenario"',
      to: '"proof": "review"',
      field: "proof",
    },
    { name: "an answer that the script does not know", from: '"In"', to: '"Maybe"', field: "answer" },
    { name: "a key that the schema does not have", from: '"bears"', to: '"bear"', field: "bear" },
    { name: "a system mark that is not one of the three", from: '"chat"', to: '"S, A"', field: "system" },
  ])("refuses $name", ({ from, to, field }) =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(decode(validFile.replace(from, to)));

      assert.include(error.message, `["${field}"]`);
    }),
  );

  it.effect("decodes an acceptance line, and refuses one with no feature [DC-08]", () =>
    Effect.gen(function* () {
      const rows = yield* decode(lineFile);
      const error = yield* Effect.flip(decode(lineFile.replace('\n  "feature": "TH-27",', "")));

      assert.deepInclude(rows[0], { feature: RowId.make("TH-27") });
      assert.include(error.message, '["feature"]');
    }),
  );
});

describe("a data file of results", () => {
  const pictureFile = '[{ "kind": "picture-compare", "row": "LP-45", "agrees": true }]';

  const liveRunFile = (commit: string) => `[{
    "kind": "live-run",
    "journey": "JO-01",
    "harness": "codex",
    "passed": true,
    "commit": "${commit}",
    "date": "2026-12-21T10:00:00Z",
    "cliVersion": "1.0.0"
  }]`;

  it.effect("decodes a picture compare, and refuses one with no `agrees` [MA-818]", () =>
    Effect.gen(function* () {
      const results = yield* decodeResults(pictureFile);
      const error = yield* Effect.flip(decodeResults(pictureFile.replace(', "agrees": true', "")));

      assert.deepInclude(results[0], { row: RowId.make("LP-45"), agrees: true });
      assert.include(error.message, '["agrees"]');
    }),
  );

  it.effect("takes a live run with a SHA of 40 hex characters, and refuses one with a ref [LJ-17]", () =>
    Effect.gen(function* () {
      const sha = "0123456789abcdef0123456789abcdef01234567";
      const results = yield* decodeResults(liveRunFile(sha));
      const error = yield* Effect.flip(decodeResults(liveRunFile("main")));

      assert.deepInclude(results[0], { kind: "live-run", commit: sha });
      assert.include(error.message, '["commit"]');
    }),
  );
});
