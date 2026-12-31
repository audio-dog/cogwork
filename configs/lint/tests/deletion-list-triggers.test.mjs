import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { layers, lowerModulesOf, testAndFixtureFiles } from "../oxlint/module-table.ts";
import { repoRoot } from "./rule-test-harness.mjs";

const engineSource = path.join(repoRoot, "packages/engine/src");

const keptFiles = {
  "[RD-1202]": "triggers/provider-trigger-source.ts",
  "[RD-1203]": "triggers/provider-polling-stream.ts",
  "[RD-1205]": "triggers/tracker-trigger-source-poll-state.ts",
  "[RD-1206]": "triggers/clock-source.ts",
  "[RD-1207]": "triggers/workflow-options.ts",
  "[RD-1211]": "triggers/trigger-observation-assignees.ts",
  "[RD-1255]": "stacks/tracker-trigger-source-stack.ts",
  "[RD-1431]": "connections/granola-login.ts",
  "[RD-1432]": "connections/slack-login.ts",
  "[RD-1702]": "github/actions-job-log.ts",
  "[RD-1709]": "github/client-pull-closing-references.ts",
  "[RD-1721]": "github/pull-request-behind-merged.ts",
  "[RD-1722]": "github/pull-request-prose.ts",
  "[RD-1723]": "github/pull-request-read-plan.ts",
  "[RD-1724]": "github/pull-request-trigger-source.ts",
  "[RD-1738]": "linear/labelled-reads.ts",
  "[RD-1743]": "slack/slack-work-context.ts",
  "[RD-1745]": "granola/granola-http.ts",
  "[RD-1747]": "granola/granola-source-adapters.ts",
  "[RD-1812]": "testing/scripted-source.ts",
};

for (const [row, file] of Object.entries(keptFiles)) {
  test(`${row} ${file} is at its target, and not in the root`, () => {
    const places = [file, path.basename(file)].filter((place) => existsSync(path.join(engineSource, place)));

    assert.deepEqual(places, [file]);
  });
}

test("[RD-1206] the clock source, the issue Workflow templates and the contracts do not name schedule.sweep", () => {
  const files = [
    "packages/engine/src/triggers/clock-source.ts",
    "packages/engine/src/issue-workflow-catalog.ts",
    ...globSync("packages/contracts/src/**/*.ts", { cwd: repoRoot }),
  ];
  const faults = files.filter((file) =>
    readFileSync(path.join(repoRoot, file), "utf8").includes("schedule.sweep"),
  );

  assert.deepEqual(faults, []);
});

test("[CS-11] the table has the modules of the Trigger files in their layers", () => {
  const modules = ["slack", "granola", "triggers", "stacks", "connections"];

  assert.deepEqual(
    layers.map((layer) => layer.filter((module) => modules.includes(module))),
    [[], ["slack", "granola"], ["triggers", "stacks"], [], ["connections"]],
  );
});

const vendorImportsIn = (text) =>
  [...text.matchAll(/"((?:\.\.\/)+(?:github|linear|slack|granola)(?:\/[^"]*)?)"/g)].map(
    ([, specifier]) => specifier,
  );

test("[CS-12] no file of a module below the vendors imports a vendor module", () => {
  const files = globSync(
    lowerModulesOf("github").map((module) => `${module}/**/*.ts`),
    { cwd: engineSource, exclude: testAndFixtureFiles },
  );
  const faults = files.flatMap((file) =>
    vendorImportsIn(readFileSync(path.join(engineSource, file), "utf8")).map(
      (specifier) => `${file} imports ${specifier}`,
    ),
  );

  assert.notEqual(files.length, 0);
  assert.deepEqual(faults, []);
});

test("an import of a vendor module is a fault, and an import of a file with a vendor name is not", () => {
  const text = `
import { GitHubClient } from "../github/client";
import { SlackLogin } from "../connections/slack-login";
import type { SlackClient } from "../slack-client";
`;

  assert.deepEqual(vendorImportsIn(text), ["../github/client"]);
});
