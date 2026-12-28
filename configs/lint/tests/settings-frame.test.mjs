import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

registerHooks({
  resolve: (specifier, context, nextResolve) => {
    const isSourceImport =
      specifier.startsWith(".") && !path.extname(specifier) && context.parentURL?.endsWith(".ts");
    return nextResolve(isSourceImport ? `${specifier}.ts` : specifier, context);
  },
});

const { settingDefinitions, settingFamilies } =
  await import("../../../packages/contracts/src/settings/definitions.ts");

const settingsFolder = "packages/contracts/src/settings";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");

const sourceFiles = () =>
  execFileSync(
    "git",
    ["ls-files", "--", "apps/**/*.ts", "apps/**/*.tsx", "packages/**/*.ts", "packages/**/*.tsx"],
    {
      cwd: repoRoot,
      encoding: "utf8",
    },
  )
    .split("\n")
    .filter((file) => file && existsSync(path.join(repoRoot, file)))
    .map((file) => ({ file, text: readText(file) }));

const makesTestDefinitions = (file) => /(?:\.test\.tsx?|-fixtures\.ts)$/.test(file);

const definitionsOutsideTheTable = (files) =>
  files
    .filter(({ file }) => !file.startsWith(`${settingsFolder}/`) && !makesTestDefinitions(file))
    .filter(({ text }) => /\bdefineSetting(?:Family)?\b/.test(text))
    .map(({ file }) => file);

test("[SET-01] only the folder of the table makes a Setting definition", () => {
  assert.deepEqual(definitionsOutsideTheTable(sourceFiles()), []);
});

test("a definition in a page or in the daemon is a fault, and one of a test is not", () => {
  const files = [
    { file: "apps/desktop/src/page.tsx", text: "const theme = defineSetting({ key });" },
    { file: "packages/engine/src/accounts.ts", text: "defineSettingFamily<boolean>({ family })" },
    { file: "packages/engine/src/store.ts", text: "settingDefinitionOf(key, settingDefinitions)" },
    { file: "packages/engine/src/store.test.ts", text: "defineSetting({ key })" },
    { file: "packages/engine/src/store-fixtures.ts", text: "defineSetting({ key })" },
    { file: `${settingsFolder}/definitions.ts`, text: "defineSetting({ key })" },
  ];

  assert.deepEqual(definitionsOutsideTheTable(files), [
    "apps/desktop/src/page.tsx",
    "packages/engine/src/accounts.ts",
  ]);
});

const importsOf = (text) =>
  [...text.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(([, specifier]) => specifier);

const staysInContracts = (specifier) =>
  /^effect(?:\/|$)/.test(specifier) ||
  (specifier.startsWith(".") && path.posix.join(settingsFolder, specifier).startsWith("packages/contracts/"));

const settingsModuleFaults = ({ index, modules }) =>
  modules.flatMap(({ name, text }) => {
    if (text === null) return [`${settingsFolder}/${name}.ts is not there`];
    return [
      ...(importsOf(index).includes(`./settings/${name}`) ? [] : [`the index does not export ${name}`]),
      ...importsOf(text)
        .filter((specifier) => !staysInContracts(specifier))
        .map((specifier) => `${name} imports ${specifier}`),
    ];
  });

const readSettingsModule = (name) => {
  const file = `${settingsFolder}/${name}.ts`;
  return { name, text: existsSync(path.join(repoRoot, file)) ? readText(file) : null };
};

test("[CS-05] contracts holds and exports the Setting definitions, which import only effect and contracts", () => {
  const faults = settingsModuleFaults({
    index: readText("packages/contracts/src/index.ts"),
    modules: ["definitions", "resolve"].map(readSettingsModule),
  });

  assert.deepEqual(faults, []);
});

test("a module that is not there, one that is not exported and an import from outside are faults", () => {
  const faults = settingsModuleFaults({
    index: 'export * from "./settings";\nexport * from "./settings/resolve";\n',
    modules: [
      {
        name: "definitions",
        text: 'import * as Schema from "effect/Schema";\nimport type { ReactNode } from "react";\nimport { x } from "../../../engine/src/x";\nimport { y } from "../base-schemas";\n',
      },
      { name: "resolve", text: null },
    ],
  });

  assert.deepEqual(faults, [
    "the index does not export definitions",
    "definitions imports react",
    "definitions imports ../../../engine/src/x",
    `${settingsFolder}/resolve.ts is not there`,
  ]);
});

const projectFileOnlyKeys = [
  "worktrees.sparsePatternsFile",
  "project.iconPath",
  "worktrees.layout.create",
  "worktrees.layout.remove",
];

const projectFileKeyFaults = (definitions) =>
  definitions.flatMap(({ key, scopes }) => {
    const onlyProjectFile = scopes.every((scope) => scope === "ProjectInput");
    const isKnownKey = projectFileOnlyKeys.includes(key);
    return [
      ...(onlyProjectFile && !isKnownKey ? [`${key} is not a key of only the Project file`] : []),
      ...(isKnownKey && !onlyProjectFile ? [`${key} has a Scope that is not the Project file`] : []),
      ...(key.startsWith("worktree.") ? [`${key} is not in the family worktrees`] : []),
    ];
  });

test("[MA-1136] the keys of only the Project file have the four names", () => {
  const familyMembers = settingFamilies.map((family) => family.of("<identity>", "<name>"));

  assert.deepEqual(projectFileKeyFaults([...settingDefinitions, ...familyMembers]), []);
});

test("a different key, a second Scope and a key of the family worktree are faults", () => {
  const faults = projectFileKeyFaults([
    { key: "project.iconPath", scopes: ["ProjectInput"] },
    { key: "worktrees.submodules", scopes: ["SettingsProfile", "ProjectInput"] },
    { key: "project.icon", scopes: ["ProjectInput"] },
    { key: "worktrees.layout.create", scopes: ["ProjectInput", "PrivateProjectOverlay"] },
    { key: "worktree.defaultMode", scopes: ["SettingsProfile"] },
  ]);

  assert.deepEqual(faults, [
    "project.icon is not a key of only the Project file",
    "worktrees.layout.create has a Scope that is not the Project file",
    "worktree.defaultMode is not in the family worktrees",
  ]);
});
