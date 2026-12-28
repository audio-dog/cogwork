import * as Schema from "effect/Schema";

import { idsIn, withoutFences } from "./printed-view.ts";
import type { ProofName } from "./report.ts";
import { type ProofKind, rowIdSource } from "./row.ts";

const bracketPattern = new RegExp(String.raw`\[(${rowIdSource}(?:,\s*${rowIdSource})*)\]`, "g");
const provesLinePattern = /^Proves:(.*)$/gm;
const lineThatRunsNoTest = /\.(?:skip|todo|fixme)\b|^\s*(?:\/\/|\/?\*)/;

const idsInBrackets = (text: string) =>
  text
    .split("\n")
    .values()
    .filter((line) => !lineThatRunsNoTest.test(line))
    .flatMap((line) => line.matchAll(bracketPattern))
    .flatMap(([, ids]) => idsIn(ids ?? ""))
    .toArray();

const idsInProvesLines = (text: string) =>
  [...withoutFences(text).matchAll(provesLinePattern)].flatMap(([, ids]) => idsIn(ids ?? ""));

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
      // These two files hold IDs in brackets as test data.
      ":(glob,exclude)packages/decisions/src/area-check.test.ts",
      ":(glob,exclude)packages/decisions/src/proof-names.test.ts",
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

export const namesInText = (place: (typeof textProofPlaces)[number], file: string, text: string) =>
  [...new Set(place.idsIn(text))].map((id): ProofName => ({ kind: place.kind, id, step: false, file }));

interface Suite {
  readonly specs: ReadonlyArray<typeof ScenarioSpec.Type>;
  readonly suites?: ReadonlyArray<Suite> | undefined;
}

const ScenarioSpec = Schema.Struct({
  file: Schema.String,
  tags: Schema.Array(Schema.String),
  tests: Schema.Array(
    Schema.Struct({
      expectedStatus: Schema.String,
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

// The output of `playwright test --list --reporter=json`. Playwright writes a tag with no `@`, and
// `expectedStatus: "skipped"` for `test.skip` and `test.fixme`.
export const ScenarioListing = Schema.fromJsonString(Schema.Struct({ suites: Schema.Array(Suite) }));

const specsOf = (suite: Suite): ReadonlyArray<typeof ScenarioSpec.Type> => [
  ...suite.specs,
  ...(suite.suites ?? []).flatMap(specsOf),
];

const namesInSpec = ({ file, tags, tests }: typeof ScenarioSpec.Type) => {
  const testsThatRun = tests.filter(({ expectedStatus }) => expectedStatus !== "skipped");
  if (testsThatRun.length === 0) return [];
  const steps = testsThatRun
    .flatMap(({ annotations }) => annotations)
    .flatMap(({ type, description }) => (type === "step" ? [description ?? ""] : []));
  return [
    ...tags.map((id): ProofName => ({ kind: "scenario", id, step: false, file })),
    ...steps.map((id): ProofName => ({ kind: "scenario", id, step: true, file })),
  ];
};

export const namesInScenarioListing = (listing: typeof ScenarioListing.Type) =>
  listing.suites.flatMap(specsOf).flatMap(namesInSpec);
