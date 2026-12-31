import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { repoRoot, trackedFiles } from "./rule-test-harness.mjs";

const scenarios = "packages/scenarios";
const liveCommand = `${scenarios}/src/live.mjs`;
const liveConfig = `${scenarios}/playwright.live.config.mjs`;
const fixture = `${scenarios}/src/cogwork.mjs`;

const importFile = (file) => import(pathToFileURL(path.join(repoRoot, file)).href);
const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const readTracked = (pathspec) => trackedFiles(pathspec).map((file) => ({ file, text: readText(file) }));

const withoutComments = (text) => text.replaceAll(/\/\*[\s\S]*?\*\/|(?:^|\s)(?:\/\/|#).*$/gm, "");

const filesWith = (files, pattern) =>
  files.filter(({ text }) => pattern.test(withoutComments(text))).map(({ file }) => file);

const valuesThatAreNotData = (value, place) => {
  const kind = value?.constructor;
  if (kind === String || kind === RegExp) return [];
  if (kind !== Array && kind !== Object) return [`${place} is not data`];
  return Object.entries(value).flatMap(([key, part]) => valuesThatAreNotData(part, `${place}.${key}`));
};

const entryKeys = ["label", "cli", "signIn", "hosts"];

const tableFaults = (harnesses) => [
  ...valuesThatAreNotData(harnesses, "harnesses"),
  ...Object.entries(harnesses).flatMap(([name, entry]) =>
    entryKeys.flatMap((key) => (Object.hasOwn(entry, key) ? [] : [`${name} has no ${key}`])),
  ),
];

test("[LJ-03] the table of the Harnesses of a live run is data, with the CLI, the sign-in and the hosts", async () => {
  const { harnesses } = await importFile(`${scenarios}/src/live-harness.mjs`);

  assert.notDeepEqual(harnesses, {});
  assert.deepEqual(tableFaults(harnesses), []);
});

test("a function, a class instance and an entry with no hosts are faults", () => {
  const entry = { label: "Codex", cli: "codex", signIn: [".codex/auth.json"], hosts: [] };

  assert.deepEqual(
    tableFaults({
      codex: { ...entry, signedIn: { args: ["login", "status"], shows: /Logged in/ } },
      claude: { ...entry, signedIn: { shows: () => true } },
      cursor: { ...entry, hosts: new Set() },
      gemini: { label: "Gemini", cli: "gemini", signIn: [] },
    }),
    [
      "harnesses.claude.signedIn.shows is not data",
      "harnesses.cursor.hosts is not data",
      "gemini has no hosts",
    ],
  );
});

const givesALiveHarness = /[{,]\s*["']?liveHarness["']?\s*[:,}]/;
const namesTheLiveConfig = /playwright\.live\.config/;

const isCode = ({ file }) => /\.(?:mjs|cjs|js|ts|tsx)$/.test(file);

test("[LJ-06] only the live config gives a Scenario a real Harness, and the default is none", () => {
  const code = readTracked(scenarios).filter(isCode);
  const harnessModule = `${scenarios}/src/live-harness`;

  assert.deepEqual(filesWith(code, givesALiveHarness), [liveConfig, fixture]);
  assert.deepEqual(filesWith(code, /\bfindLiveHarness\b/), [
    fixture,
    `${harnessModule}.mjs`,
    `${harnessModule}.test.ts`,
    liveCommand,
  ]);
  assert.match(readText(fixture), /\bliveHarness: \[undefined, \{ option: true \}\]/);
});

test("a Scenario or a config that gives a real Harness is a fault, and a comment is not", () => {
  const files = [
    { file: "a.mjs", text: 'test.use({ liveHarness: "codex" });' },
    { file: "b.mjs", text: "export default { use: { viewport: { width: 1 }, liveHarness } };" },
    { file: "c.mjs", text: '// use: { liveHarness: "codex" }' },
    { file: "d.mjs", text: 'export default { timeout: 1, // long\n  liveHarness: "codex" };' },
    { file: "e.ts", text: "const liveHarness = { cli };\nstart({ live: liveHarness, cli });" },
  ];

  assert.deepEqual(filesWith(files, givesALiveHarness), ["a.mjs", "b.mjs", "d.mjs"]);
});

const startsALiveRun =
  /\blive\.mjs\b|\bscenarios:live\b|playwright\.live\.config|\b(?:pnpm|npm|turbo)\b[^&|;\n]*\slive(?:\s|$)/m;

const scriptsThatStartALiveRun = (manifests) =>
  manifests.flatMap(({ file, text }) =>
    Object.entries(JSON.parse(text).scripts ?? {})
      .filter(([, command]) => startsALiveRun.test(command))
      .map(([name]) => `${file} ${name}`),
  );

test("[LJ-06] only the command uses the live config, and no other script and no CI workflow runs it", () => {
  assert.deepEqual(filesWith(readTracked(scenarios).filter(isCode), namesTheLiveConfig), [liveCommand]);
  assert.deepEqual(scriptsThatStartALiveRun(readTracked("*package.json")), [
    "package.json scenarios:live",
    `${scenarios}/package.json live`,
  ]);
  assert.deepEqual(filesWith([...readTracked(".github"), ...readTracked("scripts")], startsALiveRun), []);
});

test("a script and a workflow that start a live run are faults, and `pnpm scenarios` is not", () => {
  const manifest = {
    scenarios: "pnpm --filter @cogwork/scenarios scenarios",
    nightly: "pnpm scenarios:live a.scenario.mjs --harness codex",
    direct: "playwright test --config playwright.live.config.mjs",
    filtered: 'pnpm --filter "@cogwork/scenarios" live a.scenario.mjs',
    inFolder: "cd packages/scenarios && pnpm live",
  };
  const workflows = [
    { file: "live.yml", text: "- run: node packages/scenarios/src/live.mjs a.scenario.mjs" },
    { file: "checks.yml", text: "# pnpm scenarios:live does not run here\n- run: pnpm scenarios" },
  ];

  assert.deepEqual(
    scriptsThatStartALiveRun([{ file: "package.json", text: JSON.stringify({ scripts: manifest }) }]),
    ["package.json nightly", "package.json direct", "package.json filtered", "package.json inFolder"],
  );
  assert.deepEqual(filesWith(workflows, startsALiveRun), ["live.yml"]);
});

test("[LJ-06] the command and the live config ask for the refusal, and the config stops in CI", async (t) => {
  const { CI } = process.env;
  t.after(() => (CI === undefined ? delete process.env.CI : Object.assign(process.env, { CI })));
  process.env.CI = "1";

  assert.deepEqual(
    filesWith(
      [liveCommand, liveConfig].map((file) => ({ file, text: readText(file) })),
      /\bliveRunRefusal\(/,
    ),
    [liveCommand, liveConfig],
  );
  await assert.rejects(importFile(liveConfig), /does not run in CI/);
});
