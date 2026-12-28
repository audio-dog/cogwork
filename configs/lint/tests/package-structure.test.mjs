import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { foldersThatImportTheRoot, modulesUnderRule } from "../oxlint/module-table.ts";
import { repoRoot } from "./rule-test-harness.mjs";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const readJson = (file) => JSON.parse(readText(file));
const linesOf = (text) => text.split("\n").filter(Boolean);

const { scripts } = readJson("package.json");
const pullRequestWorkflow = readText(".github/workflows/pull-request.yml");
const workspacePackages = globSync("{packages,apps,configs}/*/package.json", { cwd: repoRoot }).map(
  (file) => ({ folder: path.dirname(file), manifest: readJson(file) }),
);

const structureJobRuns = (workflow, command) => {
  const jobs = workflow.split(/^ {2}(?=[\w-]+:$)/m);
  const structureJob = jobs.find((job) => job.startsWith("structure:")) ?? "";
  return structureJob.split("\n").some((line) => line.trim().replace(/^- /, "") === `run: ${command}`);
};

const structureStepFaults = ({ scripts, workflow }, name, tool) => [
  ...(scripts[name] === tool ? [] : [`the script ${name} is not ${tool}`]),
  ...(structureJobRuns(workflow, `pnpm ${name}`) ? [] : [`the job structure does not run pnpm ${name}`]),
];

const workflowWithStructureCommand = (command) => `jobs:
  test:
    steps:
      - run: pnpm test

  structure:
    steps:
      - name: Check the structure
        run: ${command}

  typecheck:
    steps:
      - run: pnpm boundaries
      - run: pnpm knip
`;

const modulesThatArePackages = (modules, packages) =>
  packages
    .filter(({ folder, manifest }) =>
      modules.some((module) => path.basename(folder) === module || manifest.name === `@cogwork/${module}`),
    )
    .map(({ folder }) => folder);

test("[CS-04] no module of the engine is a workspace package", () => {
  const modules = [...modulesUnderRule, ...foldersThatImportTheRoot];

  assert.deepEqual(modulesThatArePackages(modules, workspacePackages), []);
});

test("a workspace package with the folder name or the package name of a module is a fault", () => {
  const packages = [
    { folder: "packages/engine", manifest: { name: "@cogwork/engine" } },
    { folder: "packages/git", manifest: { name: "@cogwork/git-client" } },
    { folder: "packages/run-lifecycle", manifest: { name: "@cogwork/runs" } },
  ];

  assert.deepEqual(modulesThatArePackages(["git", "runs"], packages), [
    "packages/git",
    "packages/run-lifecycle",
  ]);
});

const newFlatFiles = (files, knownNames) => files.filter((file) => !knownNames.includes(path.basename(file)));

const flatFilesOf = (folder) =>
  linesOf(
    execFileSync("git", ["ls-files", `:(glob)apps/desktop/src/renderer/src/${folder}/*`], {
      cwd: repoRoot,
      encoding: "utf8",
    }),
  );

const knownFlatNames = (folder) => linesOf(readText(`configs/lint/tests/renderer-flat-${folder}.txt`));

test("[CS-07] the flat folders of the renderer get no new file", () => {
  const added = ["components", "features"].flatMap((folder) =>
    newFlatFiles(flatFilesOf(folder), knownFlatNames(folder)),
  );

  assert.deepEqual(added, []);
});

test("a new flat file is a fault, and a flat file that goes is not", () => {
  const files = ["renderer/src/features/inbox.ts", "renderer/src/features/new-screen.ts"];

  assert.deepEqual(newFlatFiles(files, ["inbox.ts", "deleted-screen.ts"]), [
    "renderer/src/features/new-screen.ts",
  ]);
});

const dependencyFields = ["dependencies", "devDependencies", "peerDependencies"];

const importedWithoutExports = (manifests) => {
  const importedNames = manifests.flatMap((manifest) =>
    dependencyFields.flatMap((field) => Object.keys(manifest[field] ?? {})),
  );
  return manifests.filter(({ name, exports }) => importedNames.includes(name) && !exports);
};

const packageEdgeFaults = ({ manifests, ci }) => [
  ...importedWithoutExports(manifests).map(({ name }) => `${name} has no exports field`),
  ...structureStepFaults(ci, "boundaries", "turbo boundaries"),
];

test("[CS-20] an imported package has an exports field, and CI runs turbo boundaries", () => {
  const faults = packageEdgeFaults({
    manifests: workspacePackages.map(({ manifest }) => manifest),
    ci: { scripts, workflow: pullRequestWorkflow },
  });

  assert.deepEqual(faults, []);
});

test("a missing exports field, a different boundaries script and a missing CI step are faults", () => {
  const faults = packageEdgeFaults({
    manifests: [
      {
        name: "app",
        dependencies: { open: "workspace:*", runtime: "workspace:*" },
        devDependencies: { tooling: "workspace:*" },
        peerDependencies: { host: "workspace:*" },
      },
      { name: "open", exports: { ".": "./src/index.ts" } },
      { name: "runtime" },
      { name: "tooling" },
      { name: "host" },
    ],
    ci: {
      scripts: { boundaries: "echo boundaries" },
      workflow: workflowWithStructureCommand("pnpm knip"),
    },
  });

  assert.deepEqual(faults, [
    "runtime has no exports field",
    "tooling has no exports field",
    "host has no exports field",
    "the script boundaries is not turbo boundaries",
    "the job structure does not run pnpm boundaries",
  ]);
});

const knipFaults = ({ knipConfig, ci }) => [
  ...(knipConfig.workspaces["packages/engine"]?.includeEntryExports === true
    ? []
    : ["Knip does not count the exports of the entry of the engine"]),
  ...structureStepFaults(ci, "knip", "knip"),
];

test("[CS-24] CI runs Knip, and Knip counts the exports of the entry of the engine", () => {
  const faults = knipFaults({
    knipConfig: readJson("knip.json"),
    ci: { scripts, workflow: pullRequestWorkflow },
  });

  assert.deepEqual(faults, []);
});

test("a Knip configuration without the entry exports, a different knip script and a missing CI step are faults", () => {
  const faults = knipFaults({
    knipConfig: { workspaces: { "packages/engine": { entry: ["src/**/*.test.ts"] } } },
    ci: {
      scripts: { knip: "knip --no-exit-code" },
      workflow: workflowWithStructureCommand("pnpm boundaries"),
    },
  });

  assert.deepEqual(faults, [
    "Knip does not count the exports of the entry of the engine",
    "the script knip is not knip",
    "the job structure does not run pnpm knip",
  ]);
});
