import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const scenarioFolder = "packages/scenarios";
const sourceFolder = `${scenarioFolder}/src`;

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const readTexts = (files) => Object.fromEntries(files.map((file) => [file, readText(file)]));

const trackedCode = (...folders) =>
  spawnSync("git", ["ls-files", ...folders], { cwd: repoRoot, encoding: "utf8", maxBuffer: 2 ** 26 })
    .stdout.split("\n")
    .filter((file) => /\.[cm]?[jt]sx?$/.test(file));

const importsOf = (text) =>
  [...text.matchAll(/\b(?:from|import|require)\s*\(?\s*["'`]([^"'`]+)["'`]/g)].map(
    ([, specifier]) => specifier,
  );

const faultsOf = (items, isFault, messageOf) =>
  items.flatMap((item) => (isFault(item) ? [messageOf(item)] : []));

const isInFolder = (file, folder) => file === folder || file.startsWith(`${folder}/`);

const importsScenarios = (file, text) =>
  importsOf(text).some(
    (specifier) =>
      isInFolder(specifier, "@cogwork/scenarios") ||
      isInFolder(path.posix.join(path.posix.dirname(file), specifier), scenarioFolder),
  );

const scenarioImportFaults = (texts) =>
  faultsOf(
    Object.keys(texts),
    (file) => importsScenarios(file, texts[file]),
    (file) => `${file} imports the Scenarios package`,
  );

const proxyVariables = ["HTTPS_PROXY", "NODE_USE_ENV_PROXY", "NODE_EXTRA_CA_CERTS"];

const proxyEnvironmentFaults = ({ fakeNetwork, instance }) => {
  const [, given = ""] = /\benvironment: \{([^}]*)\}/.exec(fakeNetwork) ?? [];
  const reachesLaunch = /\blaunch: \{[^}]*\benv: \{[^}]*\.\.\.network\.environment\b/.test(instance);
  return [
    ...faultsOf(
      proxyVariables,
      (name) => !given.includes(`${name}:`),
      (name) => `the proxy does not give ${name}`,
    ),
    ...(reachesLaunch ? [] : ["the launch does not have the variables of the proxy"]),
  ];
};

test("[FG-01] the app and the engine import no Scenario file, and get the fake from the environment", () => {
  const texts = readTexts(trackedCode("apps", "packages/engine"));

  assert.notEqual(Object.keys(texts).length, 0);
  assert.deepEqual(scenarioImportFaults(texts), []);
  assert.deepEqual(
    proxyEnvironmentFaults({
      fakeNetwork: readText(`${sourceFolder}/fake-network.mjs`),
      instance: readText(`${sourceFolder}/instance.mjs`),
    }),
    [],
  );
});

test("an import of the Scenarios package and a missing variable of the proxy are faults", () => {
  const faults = scenarioImportFaults({
    "apps/cli/src/by-name.ts": 'import { makeFakeGitHub } from "@cogwork/scenarios/src/fake-github.mjs";',
    "packages/engine/src/github/by-path.ts":
      'const fake = await import("../../../scenarios/src/fake-github.mjs");',
    "apps/desktop/src/path-in-a-text.ts": 'const input = { path: "packages/scenarios/AGENTS.md" };',
  });

  assert.deepEqual(faults, [
    "apps/cli/src/by-name.ts imports the Scenarios package",
    "packages/engine/src/github/by-path.ts imports the Scenarios package",
  ]);
  assert.deepEqual(
    proxyEnvironmentFaults({
      fakeNetwork: 'return { environment: { HTTPS_PROXY: url, NODE_USE_ENV_PROXY: "1" } };',
      instance: "launch: { args, env: { ...instance.env, HOME: instance.home } }",
    }),
    ["the proxy does not give NODE_EXTRA_CA_CERTS", "the launch does not have the variables of the proxy"],
  );
});

const moduleNameOf = (file) => path.posix.basename(file).replace(/\.[cm]?[jt]s$/, "");

const isScriptedSource = (file) => moduleNameOf(file) === "scripted-source";
const isFakeGitHub = (file) => moduleNameOf(file).startsWith("fake-github");

const sharedScriptFaults = (texts) =>
  Object.entries(texts).flatMap(([file, text]) => {
    const isOther = isScriptedSource(file) ? isFakeGitHub : isScriptedSource;
    return faultsOf(importsOf(text), isOther, (specifier) => `${file} imports ${specifier}`);
  });

test("[FG-07] the scripted source of the engine tests and the fake GitHub import nothing from each other", () => {
  const fakeGitHub = globSync(`${sourceFolder}/fake-github*.mjs`, { cwd: repoRoot });
  const scriptedSource = globSync("packages/engine/src/scripted-source.ts", { cwd: repoRoot });

  assert.notEqual(fakeGitHub.length, 0);
  assert.deepEqual(sharedScriptFaults(readTexts([...fakeGitHub, ...scriptedSource])), []);
});

test("an import between the scripted source and the fake GitHub is a fault in each direction", () => {
  const faults = sharedScriptFaults({
    "packages/engine/src/scripted-source.ts":
      'import type { FakeGitHub } from "../../scenarios/src/fake-github.mjs";',
    "packages/scenarios/src/fake-github-issues.mjs":
      'import { githubOwner } from "./fake-github.mjs";\nimport { script } from "../../engine/src/scripted-source.ts";',
  });

  assert.deepEqual(faults, [
    "packages/engine/src/scripted-source.ts imports ../../scenarios/src/fake-github.mjs",
    "packages/scenarios/src/fake-github-issues.mjs imports ../../engine/src/scripted-source.ts",
  ]);
});

const instanceFile = `${sourceFolder}/instance.mjs`;

const fileCalls = (text = "", name) => new RegExp(`\\b${name}\\(`).test(text);

const callFaults = (texts) => [
  ...["makeFakeGitHub", "startFakeNetwork"].flatMap((name) => [
    ...(fileCalls(texts[instanceFile], name) ? [] : [`${instanceFile} does not call ${name}`]),
    ...faultsOf(
      Object.keys(texts),
      (file) => file !== instanceFile && fileCalls(texts[file], name),
      (file) => `${file} calls ${name}`,
    ),
  ]),
  ...faultsOf(
    [`${sourceFolder}/start-cogwork.mjs`, `${sourceFolder}/open.mjs`],
    (file) => !fileCalls(texts[file], "prepareInstance"),
    (file) => `${file} does not call prepareInstance`,
  ),
];

test("[FG-08] only prepareInstance starts the fake GitHub and the proxy, for a Scenario and for an open instance", () => {
  assert.deepEqual(callFaults(readTexts(globSync(`${sourceFolder}/**/*.mjs`, { cwd: repoRoot }))), []);
});

test("a second start of a fake, and an instance without prepareInstance, are faults", () => {
  const faults = callFaults({
    [instanceFile]: "const github = await makeFakeGitHub(folder, home);",
    [`${sourceFolder}/start-cogwork.mjs`]: "const instance = await prepareInstance(live, options);",
    [`${sourceFolder}/open.mjs`]: "const network = await startFakeNetwork(folder, hosts);",
  });

  assert.deepEqual(faults, [
    `${instanceFile} does not call startFakeNetwork`,
    `${sourceFolder}/open.mjs calls startFakeNetwork`,
    `${sourceFolder}/open.mjs does not call prepareInstance`,
  ]);
});
