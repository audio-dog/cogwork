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

  it("does not read a test that does not run", () => {
    const text = `
      it.skip("keeps the name [CM-12]", () => {});
      it.todo("refuses an empty name [AS-01]");
      // it("keeps the order [CM-13]", () => {});
    `;

    expect(idsIn("module-test", text)).toEqual([]);
  });

  it("reads the `Proves:` line of a document, and not an ID in its prose or in a code fence", () => {
    const text =
      "# Security\n\nProves: SP-01, SP-08\n\nSee [PF-04] and SP-20.\n\n```md\nProves: SP-09\n```\n";

    expect(idsIn("document", text)).toEqual(["SP-01", "SP-08"]);
  });

  it.effect(
    "reads the tags and the declared steps of each Scenario that runs, from the list of Playwright",
    () =>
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
            "tests": [{
              "expectedStatus": "passed",
              "annotations": [{ "type": "step", "description": "TH-27.1" }, { "type": "slow" }],
              "results": []
            }]
          }, {
            "title": "A Scenario with test.skip",
            "tags": ["TH-30"],
            "file": "pin.scenario.mjs",
            "tests": [{
              "expectedStatus": "skipped",
              "annotations": [{ "type": "step", "description": "TH-30.1" }, { "type": "skip" }],
              "results": []
            }]
          }],
          "suites": [{
            "title": "group",
            "file": "rename.scenario.mjs",
            "specs": [{
              "title": "nested",
              "tags": ["JO-01"],
              "file": "rename.scenario.mjs",
              "tests": [{ "expectedStatus": "passed", "annotations": [], "results": [] }]
            }]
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
