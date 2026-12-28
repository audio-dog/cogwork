import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const isInEngineSource = (file) => existsSync(path.join(repoRoot, "packages/engine/src", file));

const { dependencies, exports: packageExports } = JSON.parse(readText("packages/engine/package.json"));

const goneModules = [
  { title: "[RD-1240] the resume policy is gone", module: "resume-policy" },
  { title: "[RD-1241] the session choice is gone", module: "session-choice" },
  { title: "[RD-1616] the model catalog is gone", module: "model-catalog" },
  { title: "[RD-1617] the index of the owned tools is gone", module: "tools/index" },
  { title: "[RD-1701] the index of github is gone", module: "github/index" },
  { title: "[RD-1726] the index of linear is gone", module: "linear/index" },
  { title: "[RD-1803] the cooldown is gone", module: "cooldown" },
];

for (const { title, module } of goneModules) {
  test(title, () => {
    assert.deepEqual([`${module}.ts`, `${module}.test.ts`].filter(isInEngineSource), []);
  });
}

const testSupportFiles = [
  { title: "[RD-1807] the log probe is in testing", file: "testing/log-probe.ts" },
  {
    title: "[RD-1808] the fetch double that counts requests is in testing",
    file: "testing/provider-request-counting.ts",
  },
  { title: "[RD-1809] the run-critical caller is in testing", file: "testing/request-caller.ts" },
  {
    title: "[RD-1811] the temporary Control store is in testing",
    file: "testing/temporary-control-store.ts",
  },
];

for (const { title, file } of testSupportFiles) {
  test(title, () => {
    assert.ok(isInEngineSource(file), `packages/engine/src/${file} is not there`);
  });
}

const specifiersOf = (list) =>
  list
    .split(",")
    .map((specifier) => specifier.trim().replace(/^type\s+/, ""))
    .filter(Boolean)
    .map((specifier) => specifier.split(/\s+as\s+/));

const namesOfExport = (statement) => {
  const namespace = statement.match(/^export \* as (\w+)/);
  if (namespace) return [namespace[1]];
  const list = statement.match(/^export (?:type )?\{([^}]*)\}/);
  if (list) return specifiersOf(list[1]).map((names) => names.at(-1));
  return [statement.trim()];
};

const exportedNames = (entry) =>
  entry
    .split(/^(?=export\b)/m)
    .filter((statement) => statement.startsWith("export"))
    .flatMap(namesOfExport);

const importedNames = (source) =>
  [...source.matchAll(/^import (?:type )?\{([^}]*)\} from "@cogwork\/engine"/gm)].flatMap(([, list]) =>
    specifiersOf(list).map(([name]) => name),
  );

const exportsWithNoImporter = (entry, sources) => {
  const imported = new Set(sources.flatMap(importedNames));
  return exportedNames(entry).filter((name) => !imported.has(name));
};

const sourcesThatNameTheEngine = () =>
  execFileSync(
    "git",
    ["grep", "-lF", '"@cogwork/engine"', "--", "*.ts", "*.tsx", "*.mjs", ":!packages/engine"],
    { cwd: repoRoot, encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean)
    .map(readText);

test("[RD-1814] the entry of the engine is src/index.ts, and each export has an importer outside the engine", () => {
  assert.equal(packageExports["."], "./src/index.ts");
  assert.deepEqual(
    exportsWithNoImporter(readText("packages/engine/src/index.ts"), sourcesThatNameTheEngine()),
    [],
  );
});

test("an export that no import names, and an export of a form that hides its names, are faults", () => {
  const entry = `export * as Used from "./used";
export { inner as renamed, unused } from "./values";
export type { Shape } from "./shape";
export * from "./hidden";
`;
  const sources = [
    `import { Used as Local, type Shape } from "@cogwork/engine";`,
    `import type {
  renamed,
} from "@cogwork/engine";`,
    `import { unused } from "./unused";`,
  ];

  assert.deepEqual(exportsWithNoImporter(entry, sources), ["unused", 'export * from "./hidden";']);
});

const dependenciesThatStay = [
  { title: "[RD-1829] the engine depends on the contracts", name: "@cogwork/contracts" },
  { title: "[RD-1830] the engine depends on Effect", name: "effect" },
  { title: "[RD-1831] the engine depends on the SQLite client of Effect", name: "@effect/sql-sqlite-node" },
  { title: "[RD-1832] the engine depends on Drizzle Kit", name: "drizzle-kit" },
  { title: "[RD-1833] the engine depends on Drizzle ORM", name: "drizzle-orm" },
  { title: "[RD-1834] the engine depends on proper-lockfile", name: "proper-lockfile" },
  { title: "[RD-1835] the engine depends on the Linear SDK", name: "@linear/sdk" },
];

for (const { title, name } of dependenciesThatStay) {
  test(title, () => {
    assert.ok(Object.hasOwn(dependencies, name), `${name} is not in the dependencies of the engine`);
  });
}
