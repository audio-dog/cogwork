import { assert, describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { namesInScenarioListing, namesInText, ScenarioListing, textProofPlaces } from "./proof-names.ts";

const idsIn = (kind: string, text: string) =>
  textProofPlaces
    .filter((place) => place.kind === kind)
    .flatMap((place) => namesInText(place, "file", text))
    .map(({ id }) => id);

describe("the rows that a proof names", () => {
  it("reads the IDs in brackets of a test title, and no other brackets", () => {
    const text = `
      it("keeps the name when the Harness changes [CM-12, CM-13]", () => {});
      it("reads the first item [0] of [items]", () => {});
      it("refuses an empty name [AS-01]", () => {});
    `;

    expect(idsIn("module-test", text)).toEqual(["CM-12", "CM-13", "AS-01"]);
  });

  it("reads the `Proves:` line of a document, and not an ID in its prose", () => {
    const text = "# Security\n\nProves: SP-01, SP-08\n\nSee [PF-04] and SP-20.\n";

    expect(idsIn("document", text)).toEqual(["SP-01", "SP-08"]);
  });

  // Playwright 1.65 wrote this shape, and the tag with no `@`, for a Scenario with
  // `{ tag: ["@TH-27"], annotation: [{ type: "step", description: "TH-27.1" }] }`.
  it.effect("reads the tags and the declared steps from the list of Playwright", () =>
    Effect.gen(function* () {
      const listing = yield* Schema.decodeEffect(ScenarioListing)(`{
        "config": {},
        "suites": [{
          "title": "rename.scenario.mjs",
          "file": "rename.scenario.mjs",
          "specs": [{
            "title": "A person renames a thread",
            "tags": ["TH-27"],
            "file": "rename.scenario.mjs",
            "tests": [{ "annotations": [{ "type": "step", "description": "TH-27.1" }, { "type": "slow" }], "results": [] }]
          }],
          "suites": [{
            "title": "group",
            "file": "rename.scenario.mjs",
            "specs": [{ "title": "nested", "tags": ["JO-01"], "file": "rename.scenario.mjs", "tests": [] }]
          }]
        }]
      }`);

      assert.deepStrictEqual(namesInScenarioListing(listing), [
        { kind: "scenario", id: "TH-27", step: false, file: "rename.scenario.mjs" },
        { kind: "scenario", id: "TH-27.1", step: true, file: "rename.scenario.mjs" },
        { kind: "scenario", id: "JO-01", step: false, file: "rename.scenario.mjs" },
      ]);
    }),
  );
});
