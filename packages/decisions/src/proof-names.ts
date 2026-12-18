import * as Schema from "effect/Schema";

import type { ProofName } from "./report.ts";
import { type ProofKind, rowIdSource } from "./row.ts";

const bracketPattern = new RegExp(String.raw`\[(${rowIdSource}(?:,\s*${rowIdSource})*)\]`, "g");
const provesLinePattern = /^Proves:(.*)$/gm;

const idsIn = (text: string) => text.split(/[\s,]+/).filter((id) => id !== "");

const idsInBrackets = (text: string) =>
  [...text.matchAll(bracketPattern)].flatMap(([, ids]) => idsIn(ids ?? ""));

const idsInProvesLines = (text: string) =>
  [...text.matchAll(provesLinePattern)].flatMap(([, ids]) => idsIn(ids ?? ""));

/**
 * Where a proof of each kind is, and how it names its rows. The script reads the names and runs no proof:
 * the `test` job and the `scenarios` job of CI run each proof that is on `main`.
 */
export const textProofPlaces: ReadonlyArray<{
  readonly kind: ProofKind;
  readonly pathspecs: ReadonlyArray<string>;
  readonly idsIn: (text: string) => ReadonlyArray<string>;
}> = [
  {
    kind: "harness-case",
    pathspecs: [":(glob)packages/harness-testing/src/**/*.ts"],
    idsIn: idsInBrackets,
  },
  {
    kind: "module-test",
    pathspecs: [
      ":(glob)apps/**/*.test.ts",
      ":(glob)apps/**/*.test.tsx",
      ":(glob)packages/**/*.test.ts",
      ":(glob)packages/**/*.test.tsx",
      ":(glob,exclude)packages/harness-testing/**",
      // The tests of this package hold IDs as test data.
      ":(glob,exclude)packages/decisions/**",
    ],
    idsIn: idsInBrackets,
  },
  {
    kind: "structure-check",
    pathspecs: [":(glob)configs/lint/tests/*.test.mjs"],
    idsIn: idsInBrackets,
  },
  { kind: "document", pathspecs: [":(glob)docs/**/*.md"], idsIn: idsInProvesLines },
];

export const namesInText = (
  place: (typeof textProofPlaces)[number],
  file: string,
  text: string,
): ReadonlyArray<ProofName> =>
  [...new Set(place.idsIn(text))].map((id) => ({ kind: place.kind, id, step: false, file }));

interface Suite {
  readonly specs: ReadonlyArray<typeof ScenarioSpec.Type>;
  readonly suites?: ReadonlyArray<Suite> | undefined;
}

const ScenarioSpec = Schema.Struct({
  file: Schema.String,
  tags: Schema.Array(Schema.String),
  tests: Schema.Array(
    Schema.Struct({
      annotations: Schema.Array(
        Schema.Struct({ type: Schema.String, description: Schema.optional(Schema.String) }),
      ),
    }),
  ),
});

const Suite = Schema.Struct({
  specs: Schema.Array(ScenarioSpec),
  suites: Schema.optional(Schema.Array(Schema.suspend((): Schema.Codec<Suite> => Suite))),
});

/** What `playwright test --list --reporter=json` writes. It starts no app. */
export const ScenarioListing = Schema.fromJsonString(Schema.Struct({ suites: Schema.Array(Suite) }));

const specsOf = (suite: Suite): ReadonlyArray<typeof ScenarioSpec.Type> => [
  ...suite.specs,
  ...(suite.suites ?? []).flatMap(specsOf),
];

/** A tag `@ID` names a row for the whole Scenario. An annotation of the type `step` names a row for one step. */
export const namesInScenarioListing = (listing: typeof ScenarioListing.Type): ReadonlyArray<ProofName> =>
  listing.suites
    .flatMap(specsOf)
    .flatMap(({ file, tags, tests }) => [
      ...tags.map((id) => ({ kind: "scenario" as const, id, step: false, file })),
      ...tests
        .flatMap(({ annotations }) => annotations)
        .flatMap(({ type, description }) =>
          type === "step" && description !== undefined
            ? [{ kind: "scenario" as const, id: description, step: true, file }]
            : [],
        ),
    ]);
