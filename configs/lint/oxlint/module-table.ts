export const layers: ReadonlyArray<ReadonlyArray<string>> = [
  ["cogwork-tools", "performance", "daemon"],
  ["github", "linear", "slack", "granola"],
  ["triggers", "work-item-state", "coordination", "scheduler", "runs", "workflows", "stacks", "start-over"],
  ["chat-queue"],
  [
    "sqlite",
    "control-store",
    "thread-store",
    "threads",
    "events",
    "settings",
    "projects",
    "harness-accounts",
    "git",
    "connections",
    "plugins",
    "mcp",
    "issue-tracker",
    "source-control",
    "request-budget",
  ],
];

export const foldersThatImportTheRoot: ReadonlyArray<string> = [
  "connections",
  "git",
  "github",
  "granola",
  "issue-tracker",
  "linear",
  "slack",
  "stacks",
  "tools",
  "triggers",
];

export const testAndFixtureFiles = ["**/*.test.ts", "**/*-fixtures.ts", "**/fixtures/**", "**/testing/**"];

const leavingTheFolder = ["..", "../**", "./../**"];

const fixtureImports = [
  "./*-fixtures",
  "./*/*-fixtures",
  "../*-fixtures",
  "../*/*-fixtures",
  "./**/fixtures/**",
  "../**/fixtures/**",
];

export const lowerModulesOf = (module: string) =>
  layers.slice(layers.findIndex((modules) => modules.includes(module)) + 1).flat();

const restrictedImports = (group: ReadonlyArray<string>, message: string) => [
  "error",
  { patterns: [{ group, message }] },
];

export const sourceImportOverride = {
  files: ["packages/engine/src/**"],
  excludeFiles: testAndFixtureFiles,
  rules: {
    "no-restricted-imports": restrictedImports(
      fixtureImports,
      "Rule: a source file does not import a fixtures file. Why: fixtures are test support, and the daemon would load test data. Fix: move the shared value into a source file, or import the fixtures from a test file.",
    ),
  },
};

export const unlistedFolderOverride = {
  files: ["packages/engine/src/*/*.ts"],
  excludeFiles: [
    ...testAndFixtureFiles,
    ...foldersThatImportTheRoot.map((folder) => `packages/engine/src/${folder}/**`),
  ],
  rules: {
    "no-restricted-imports": restrictedImports(
      [...leavingTheFolder, ...fixtureImports],
      "Rule: a folder of packages/engine/src is a module of the table in configs/lint/oxlint/module-table.ts. Why: the table is the one list of the modules and their layers (ADR 0070). Fix: add the module to its layer in the table in the same pull request.",
    ),
  },
};

export const moduleImportOverrides = (modules: ReadonlyArray<string>) =>
  modules.map((module) => ({
    files: [`packages/engine/src/${module}/**`],
    excludeFiles: testAndFixtureFiles,
    rules: {
      "no-restricted-imports": restrictedImports(
        [...leavingTheFolder, ...lowerModulesOf(module).map((lower) => `!../${lower}/*`), ...fixtureImports],
        `Rule: a file of the module ${module} imports only a file of its own folder or of a module in a layer below it, and no fixtures file. Why: an import that goes up or sideways makes a cycle that the composition root cannot break, and a file at the root of src/ is code that is not moved yet (ADR 0070). Fix: take the value through a port that a lower module declares, or move the code into a module that may import it.`,
      ),
    },
  }));

export const modulesUnderRule = layers.flat().filter((module) => !foldersThatImportTheRoot.includes(module));
