import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { repoRoot } from "./rule-test-harness.mjs";

const trackedCatalogs = (...options) =>
  execFileSync("git", ["ls-files", ...options, "--", ":(glob)docs/research/**/*catalog*"], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);

const catalogs = trackedCatalogs();

const ignoresACatalog = (pattern) =>
  trackedCatalogs("--cached", "--ignored", `--exclude=${pattern}`).length > 0;

// Oxfmt matches an override glob that has no slash against the file name only.
const matchesOverrideGlob = (file, glob) => {
  const relativeGlob = glob.replace(/^\.\//, "");
  return path.matchesGlob(relativeGlob.includes("/") ? file : path.basename(file), relativeGlob);
};

const overridesACatalog = ({ files, excludeFiles = [] }) =>
  catalogs.some(
    (file) =>
      files.some((glob) => matchesOverrideGlob(file, glob)) &&
      !excludeFiles.some((glob) => matchesOverrideGlob(file, glob)),
  );

const tokenLimitExclude = (preCommitConfig) => {
  const hook = preCommitConfig
    .split(/^ *- (?=id: )/m)
    .find((part) => part.startsWith("id: file-token-limit\n"));
  const verbosePattern = hook?.match(/^ {8}exclude: \|\n((?: {10}.*\n)+)/m)?.[1];
  assert.ok(verbosePattern, "file-token-limit has no exclude pattern in a block");
  return new RegExp(verbosePattern.replace("(?x)", "").replace(/#.*$/gm, "").replace(/\s+/g, ""));
};

const catalogFormatFaults = ({ oxfmtConfig, preCommitConfig }) => {
  const { ignorePatterns = [], overrides = [] } = oxfmtConfig;
  const exclude = tokenLimitExclude(preCommitConfig);
  return [
    ...ignorePatterns.filter(ignoresACatalog).map((pattern) => `the ignore pattern ${pattern}`),
    ...overrides.filter(overridesACatalog).map(({ files }) => `the override of ${files.join(", ")}`),
    ...(catalogs.some((file) => exclude.test(file)) ? ["the exclude pattern of file-token-limit"] : []),
  ];
};

test("[UP-11] Oxfmt and the file token limit treat a catalog as each other file", async () => {
  const { default: oxfmtConfig } = await import(pathToFileURL(path.join(repoRoot, "oxfmt.config.ts")).href);
  const preCommitConfig = readFileSync(path.join(repoRoot, ".pre-commit-config.yaml"), "utf8");

  assert.notEqual(catalogs.length, 0, "expected to find catalogs in docs/research");
  assert.deepEqual(catalogFormatFaults({ oxfmtConfig, preCommitConfig }), []);
});

test("an ignore pattern, an override and a token limit exclude that match a catalog are faults", () => {
  const faults = catalogFormatFaults({
    oxfmtConfig: {
      ignorePatterns: ["**/*.gen.ts", "docs/"],
      overrides: [
        { files: ["apps/**"] },
        { files: ["docs/**"], excludeFiles: ["docs/research/**"] },
        { files: ["./docs/research/*.md"] },
        { files: ["*.ts", "*.md"] },
      ],
    },
    preCommitConfig: `repos:
  - repo: local
    hooks:
      - id: file-token-limit
        exclude: |
          (?x)^(
            pnpm-lock\\.yaml
            | docs/.*\\.md # each document
          )$
`,
  });

  assert.deepEqual(faults, [
    "the ignore pattern docs/",
    "the override of ./docs/research/*.md",
    "the override of *.ts, *.md",
    "the exclude pattern of file-token-limit",
  ]);
});
