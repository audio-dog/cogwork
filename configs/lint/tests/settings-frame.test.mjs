import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { layers } from "../oxlint/module-table.ts";
import { repoRoot } from "./rule-test-harness.mjs";

registerHooks({
  resolve: (specifier, context, nextResolve) => {
    const isSourceImport =
      specifier.startsWith(".") && !path.extname(specifier) && context.parentURL?.endsWith(".ts");
    return nextResolve(isSourceImport ? `${specifier}.ts` : specifier, context);
  },
});

const settingsFolder = "packages/contracts/src/settings";

const { settingDefinitions, settingFamilies } = await import(
  pathToFileURL(path.join(repoRoot, settingsFolder, "definitions.ts")).href
);

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");

const trackedFiles = (...patterns) =>
  execFileSync("git", ["ls-files", "--", ...patterns], { cwd: repoRoot, encoding: "utf8" })
    .split("\n")
    .filter(Boolean)
    .map((file) => ({ file, text: readText(file) }));

const sourceFiles = () => trackedFiles("apps/*.ts", "apps/*.tsx", "packages/*.ts", "packages/*.tsx");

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
    modules: ["definitions", "resolve", "state"].map(readSettingsModule),
  });

  assert.deepEqual(faults, []);
});

test("a module that is not there, one that is not exported and an import from outside are faults", () => {
  const faults = settingsModuleFaults({
    index: 'export * from "./settings";\nexport * from "./settings/resolve";\n',
    modules: [
      {
        name: "definitions",
        text: 'import * as Schema from "effect/Schema";\nimport { chat } from "@tanstack/ai";\nimport { x } from "../../../engine/src/x";\nimport { y } from "../base-schemas";\n',
      },
      { name: "resolve", text: null },
    ],
  });

  assert.deepEqual(faults, [
    "the index does not export definitions",
    "definitions imports @tanstack/ai",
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

const callsModifyOfJsoncParser = (text) => /["']jsonc-parser["']/.test(text) && /\bmodify\b/.test(text);

const modifyCalls = (files) =>
  files
    .filter(({ file, text }) => !/\.test\.tsx?$/.test(file) && callsModifyOfJsoncParser(text))
    .map(({ file }) => file);

test("[SF-03] no source file of the engine calls modify of jsonc-parser", () => {
  assert.deepEqual(modifyCalls(trackedFiles("packages/engine/src/*.ts")), []);
});

test("a call of modify in a source file is a fault, and one of a test is not", () => {
  const files = [
    { file: "a.ts", text: 'import * as Jsonc from "jsonc-parser";\nJsonc.modify(text, [key], 1, {});' },
    { file: "b.ts", text: 'import { applyEdits, modify as edit } from "jsonc-parser";\nedit(text);' },
    { file: "c.ts", text: 'import * as Jsonc from "jsonc-parser";\nJsonc.applyEdits(text, edits);' },
    { file: "d.ts", text: 'import * as Ref from "effect/Ref";\nRef.modify(ref, change);' },
    { file: "a.test.ts", text: 'import * as Jsonc from "jsonc-parser";\nJsonc.modify(text, [key], 1, {});' },
  ];

  assert.deepEqual(modifyCalls(files), ["a.ts", "b.ts"]);
});

const bundler =
  /(?<![\w-])(?:esbuild|rollup|rolldown|tsup|tsdown|webpack|rspack|ncc|electron-vite|vite|bun\s+build)(?![\w-])/;

const isDaemonEntry = (file) => file === "apps/cli/src/main.ts" || file.startsWith("packages/engine/src");

const namesDaemonEntry = ({ file, text }) =>
  [...text.matchAll(/[\w@./-]+/g)].some(
    ([name]) =>
      isDaemonEntry(path.posix.normalize(name)) ||
      isDaemonEntry(path.posix.join(path.posix.dirname(file), name)),
  );

const putsModuleBeforeMain = (text) => {
  const fields = /main-?fields["']?\s*[=:]\s*(\[[^\]]*\]|[\w,]+)/i.exec(text)?.[1].match(/\w+/g) ?? [];
  return fields.includes("module") && !fields.slice(0, fields.indexOf("module")).includes("main");
};

const bundleFaults = (bundles) =>
  bundles
    .filter((bundle) => bundler.test(bundle.text) && namesDaemonEntry(bundle))
    .filter(({ text }) => !putsModuleBeforeMain(text))
    .map(({ file }) => `${file} makes a bundle of the daemon with no module before main`);

const jsoncParserFaults = ({ manifests, configurations }) => [
  ...manifests.flatMap(({ file, manifest }) => [
    ...(file === "packages/engine/package.json" && manifest.dependencies?.["jsonc-parser"] !== "3.3.1"
      ? [`${file} does not have jsonc-parser 3.3.1`]
      : []),
    ...(manifest.dependencies?.["vscode-json-languageservice"] === undefined
      ? []
      : [`${file} has vscode-json-languageservice in dependencies`]),
  ]),
  ...bundleFaults([
    ...manifests.flatMap(({ file, manifest }) =>
      Object.values(manifest.scripts ?? {}).map((text) => ({ file, text })),
    ),
    ...configurations,
  ]),
];

test("[MA-1118] the engine has jsonc-parser 3.3.1, and a bundle of the daemon takes its module entry", () => {
  const faults = jsoncParserFaults({
    manifests: trackedFiles("package.json", "*/package.json").map(({ file, text }) => ({
      file,
      manifest: JSON.parse(text),
    })),
    configurations: trackedFiles(
      "*.config.ts",
      "*.config.mts",
      "*.config.js",
      "*.config.mjs",
      "*.config.cjs",
    ),
  });

  assert.deepEqual(faults, []);
});

test("a different version, the language service and a bundle with the default entry are faults", () => {
  const script = (build) => ({ file: "apps/cli/package.json", manifest: { scripts: { build } } });
  const configuration = (file, mainFields) => ({
    file,
    text: `import { build } from "esbuild";\nbuild({ entryPoints: ["../cli/src/main.ts"], ${mainFields} });`,
  });

  const faults = jsoncParserFaults({
    manifests: [
      { file: "packages/engine/package.json", manifest: { dependencies: { "jsonc-parser": "^3.3.1" } } },
      {
        file: "packages/contracts/package.json",
        manifest: { dependencies: { "vscode-json-languageservice": "5.6.1" } },
      },
      {
        file: "configs/lint/package.json",
        manifest: { devDependencies: { "vscode-json-languageservice": "5.6.1" } },
      },
      script("tsx src/main.ts"),
      script("esbuild src/main.ts --bundle"),
      script("esbuild src/main.ts --bundle --main-fields=module,main"),
    ],
    configurations: [
      configuration("apps/desktop/none.config.ts", ""),
      configuration("apps/desktop/main-first.config.ts", 'mainFields: ["main", "module"]'),
      configuration("apps/desktop/module-first.config.ts", 'mainFields: ["module", "main"]'),
      { file: "apps/desktop/vite.config.ts", text: 'import { defineConfig } from "vite";' },
    ],
  });

  assert.deepEqual(faults, [
    "packages/engine/package.json does not have jsonc-parser 3.3.1",
    "packages/contracts/package.json has vscode-json-languageservice in dependencies",
    "apps/cli/package.json makes a bundle of the daemon with no module before main",
    "apps/desktop/none.config.ts makes a bundle of the daemon with no module before main",
    "apps/desktop/main-first.config.ts makes a bundle of the daemon with no module before main",
  ]);
});

const settingsLocations = [
  'settings: path.join(root, "settings.jsonc")',
  'keybindings: path.join(root, "keybindings.jsonc")',
  'projects: path.join(root, "projects")',
  'settings: path.join(cache, "settings")',
  'schemas: path.join(cache, "schemas")',
];

const missingLocations = (text) => settingsLocations.filter((location) => !text.includes(location));

test("[RD-309, RD-410] data-folder.ts has the five locations of the settings", () => {
  assert.deepEqual(missingLocations(readText("packages/contracts/src/data-folder.ts")), []);
});

test("a location that is not there and one in a different folder are faults", () => {
  const text = settingsLocations.slice(1).join(",\n").replace('cache, "schemas"', 'root, "schemas"');

  assert.deepEqual(missingLocations(text), [
    'settings: path.join(root, "settings.jsonc")',
    'schemas: path.join(cache, "schemas")',
  ]);
});

const engineSettingsFolder = "packages/engine/src/settings";

const settingsStoreFaults = ({ lowestLayer, files }) => [
  ...(lowestLayer.includes("settings") ? [] : ["the lowest layer does not have the module settings"]),
  ...(files.some((file) => file.startsWith(`${engineSettingsFolder}/`))
    ? []
    : [`${engineSettingsFolder}/ is not there`]),
  ...files
    .filter((file) => path.posix.basename(file) === "settings-store.ts")
    .filter((file) => path.posix.dirname(file) !== engineSettingsFolder)
    .map((file) => `${file} is not in the module settings`),
];

test("[CS-11] the settings store is in the module settings of the lowest layer", () => {
  const faults = settingsStoreFaults({
    lowestLayer: layers.at(-1),
    files: trackedFiles("packages/engine/src/*.ts").map(({ file }) => file),
  });

  assert.deepEqual(faults, []);
});

test("a table and an engine with no module settings, and a store in a different folder, are faults", () => {
  const faults = settingsStoreFaults({
    lowestLayer: ["events", "projects"],
    files: ["packages/engine/src/daemon.ts", "packages/engine/src/projects/settings-store.ts"],
  });

  assert.deepEqual(faults, [
    "the lowest layer does not have the module settings",
    `${engineSettingsFolder}/ is not there`,
    "packages/engine/src/projects/settings-store.ts is not in the module settings",
  ]);
});
