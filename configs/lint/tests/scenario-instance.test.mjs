import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const scenarioFolder = "packages/scenarios";
const sourceFolder = `${scenarioFolder}/src`;

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const scriptsOf = (folder) => JSON.parse(readText(path.join(folder, "package.json"))).scripts;
const sourceFiles = (pattern) => globSync(`${sourceFolder}/${pattern}`, { cwd: repoRoot }).toSorted();
const sourceFilesWith = (pattern) =>
  sourceFiles("**/*.{js,cjs,mjs,ts}").filter((file) => pattern.test(readText(file)));

const stepsOf = (workflow, jobName) => {
  const jobs = readText(`.github/workflows/${workflow}`).split(/^ {2}(?=[\w-]+:$)/m);
  const job = jobs.find((text) => text.startsWith(`${jobName}:`)) ?? "";
  return job.split(/^ {6}- /m).slice(1);
};

const projectOf = (name) => {
  const config = readText(`${scenarioFolder}/playwright.config.mjs`);
  return new RegExp(`\\{ name: "${name}"[^}]*\\}`).exec(config)?.[0] ?? "";
};

test("[SN-03] one file starts the app of a Scenario, with the Electron API of Playwright", () => {
  const files = [`${sourceFolder}/app-lifecycle.mjs`];

  assert.deepEqual(sourceFilesWith(/\b_electron\s*\.\s*launch\s*\(/), files);
  assert.deepEqual(sourceFilesWith(/\{[^}]*\b_electron\b[^}]*\} from "@playwright\/test"/), files);
});

test("[SN-07] a Scenario is an .mjs file, and the verdict of a proof is TypeScript with a test", () => {
  const scenarios = sourceFiles("**/*.scenario.*");

  assert.notEqual(scenarios.length, 0);
  assert.deepEqual(
    scenarios.filter((file) => !file.endsWith(".mjs")),
    [],
  );
  assert.deepEqual(sourceFiles("proof.*"), [`${sourceFolder}/proof.test.ts`, `${sourceFolder}/proof.ts`]);
});

test("[SN-09] CI runs the Scenarios under Xvfb, after it permits the Chromium sandbox", () => {
  const steps = stepsOf("pull-request.yml", "scenarios");
  const permits = steps.findIndex((step) =>
    /^ *run: sudo sysctl -w kernel\.apparmor_restrict_unprivileged_userns=0$/m.test(step),
  );
  const runs = steps.findIndex((step) => /^ *run: xvfb-run .*\bpnpm scenarios'?$/m.test(step));

  assert.notEqual(permits, -1);
  assert.ok(permits < runs, "no later step runs `pnpm scenarios` with xvfb-run");
});

const instanceImport = /^import \{ prepareInstance \} from "\.\/instance\.mjs";$/m;

test("[OI-01] one function prepares an instance, for a Scenario and for an open instance", () => {
  assert.deepEqual(sourceFilesWith(/\b(?:const|let|function)\s+prepareInstance\b/), [
    `${sourceFolder}/instance.mjs`,
  ]);
  for (const name of ["start-cogwork.mjs", "open.mjs"]) {
    assert.match(readText(`${sourceFolder}/${name}`), instanceImport);
  }
});

test("[OI-02] an instance has the port 9334, and the app of the person has 9333", () => {
  const { mcpServers } = JSON.parse(readText(".mcp.json"));
  const addressOf = ({ args }) => args[args.indexOf("--browser-url") + 1];

  assert.match(readText(`${sourceFolder}/open.mjs`), /\bport\s*[:=]\s*9334\b/);
  assert.equal(addressOf(mcpServers["cogwork-instance"]), "http://127.0.0.1:9334");
  assert.equal(addressOf(mcpServers["cogwork-app"]), "http://127.0.0.1:9333");
});

test("[OI-06] the root script builds the app and then opens an instance, and the package script only opens it", () => {
  assert.equal(
    scriptsOf(".")["scenarios:open"],
    "pnpm --filter @cogwork/desktop build && pnpm --filter @cogwork/scenarios open",
  );
  assert.equal(scriptsOf(scenarioFolder).open, "node src/open.mjs");
});

test("[UP-13] the prototype Scenarios are a project and a CI workflow of their own", () => {
  const config = readText(`${scenarioFolder}/playwright.config.mjs`);
  const scripts = scriptsOf(scenarioFolder);
  const workflow = readText(".github/workflows/prototype-states.yml");
  const [, paths = ""] = /^ {4}paths:\n((?: {6}- .*\n)+)/m.exec(workflow) ?? [];

  assert.match(config, /const stateScenarios = "prototype-states-\*\.scenario\.mjs";/);
  assert.match(projectOf("prototype-states"), /\btestMatch: stateScenarios\b/);
  assert.match(projectOf("scenarios"), /\btestIgnore: stateScenarios\b/);
  assert.equal(scripts["prototype-states"], "playwright test --project=prototype-states");
  assert.equal(scripts.scenarios, "playwright test --project=scenarios");
  assert.doesNotMatch(scriptsOf(".").scenarios, /prototype-states|scenarios:states/);
  assert.match(workflow, /^ *run: xvfb-run .*\bpnpm --filter @cogwork\/scenarios prototype-states\b/m);
  for (const changed of ["apps/desktop/**", "packages/scenarios/**", "packages/ui/**", "pnpm-lock.yaml"]) {
    assert.ok(paths.includes(`- "${changed}"\n`), `a change of ${changed} does not start the workflow`);
  }
});

test("[UP-15] a prototype Scenario that fails runs again one time in CI, and two times on a different machine", () => {
  assert.match(projectOf("prototype-states"), /\bretries: process\.env\.CI \? 1 : 2\b/);
});

test("[UP-17] the three Scenarios of the prototype branches are gone", () => {
  const replaced = ["layout-prototype-runs", "settings-prototype", "workflow-editor-prototype"];

  assert.deepEqual(
    replaced.filter((name) => existsSync(path.join(repoRoot, sourceFolder, `${name}.scenario.mjs`))),
    [],
  );
});

test("[UP-18] CI does not prove a new prototype Scenario on two commits", () => {
  const step = stepsOf("pull-request.yml", "decisions").find((text) =>
    text.startsWith("name: Prove each new Scenario\n"),
  );

  assert.ok(step?.includes("':(exclude)packages/scenarios/src/prototype-states-*.scenario.mjs'"));
});
