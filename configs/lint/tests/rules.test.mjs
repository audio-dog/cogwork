import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import cogworkPlugin from "../oxlint-plugin/index.ts";
import antiSlopConfig from "../oxlint/anti-slop.ts";
import {
  moduleImportOverrides,
  sourceImportOverride,
  unlistedFolderOverride,
} from "../oxlint/module-table.ts";
import oxlintConfig from "../oxlint/root.ts";
import { fixtureRoot, lintFilesWithOxlint, lintFixturesWithOxlint, repoRoot } from "./rule-test-harness.mjs";

const oxlintRuleCases = [
  {
    extension: "test.ts",
    name: "no-export-in-test",
    reports: {
      code: "cogwork(no-export-in-test)",
      message:
        "Rule: do not export from a test file. Why: a module that imports a test file also registers and runs that file's tests, so shared code in a test file couples two suites. Fix: move the shared value into a non-test module and import it from there, or keep it local to the test file.",
    },
  },
  {
    extension: "test.ts",
    name: "no-bare-exit-failure",
    reports: {
      code: "cogwork(no-bare-exit-failure)",
      message:
        "Rule: do not assert only that an Exit failed. Why: a failure from a different guard also passes, so the test does not prove the reason (docs/agent-patterns/test-value.md). Fix: assert the reason with the failure, for example Exit.isFailure(exit) && Cause.hasInterrupts(exit.cause), the failure's _tag, or the expected text in Cause.pretty(exit.cause).",
    },
  },
  {
    extension: "ts",
    name: "no-effect-step-const-staging",
    reports: {
      code: "cogwork(no-effect-step-const-staging)",
      message:
        "Rule: avoid Effect-step const staging. Why this is wrong: this const stores an intermediate Effect step, then later code has to chase names to reconstruct validation, decision, control flow, and the final Effect. Safe remediation: do not move the step into another helper or wrapper. Inline the step into one visible Effect pipeline at the operation that performs the work; use pipe/flatMap/andThen/tap to keep sequencing continuous. Bind a local only for a final domain-shaped value with an explicit domain type, not for staged Effect inputs.",
    },
  },
  {
    extension: "ts",
    name: "no-effect-sync-effect",
    reports: {
      code: "cogwork(no-effect-sync-effect)",
      message:
        "Rule: do not return an Effect from Effect.sync. Why: the result is Effect<Effect<...>>, so the inner Effect is constructed and never run — a silent no-op. Fix: use Effect.suspend to defer building it, or call it directly when laziness is not needed.",
    },
  },
  {
    extension: "ts",
    name: "no-effect-sync-throw",
    reports: {
      code: "cogwork(no-effect-sync-throw)",
      message:
        "Rule: do not throw inside Effect.sync. Why: Effect.sync is documented as not throwing, so a thrown value becomes a defect rather than a typed failure and escapes the error channel. Fix: use Effect.try with a catch that builds a typed error, or return Effect.fail for an expected failure.",
    },
  },
  {
    extension: "ts",
    name: "import-cycle",
    reports: {
      code: "import(no-cycle)",
    },
    decisionRows: "[CS-22]",
  },
  {
    count: 3,
    extension: "ts",
    name: "no-schema-parse-options-annotation",
    reports: {
      code: "cogwork(no-schema-parse-options-annotation)",
      message:
        'Rule: do not put parseOptions in a schema annotation. Why: Effect 4.x ignores the parseOptions annotation (Effect-TS/effect#8131), so excess keys pass silently and typecheck does not see it. Fix: pass the options to the decode or encode call, for example `Schema.decodeUnknownEffect(schema, { onExcessProperty: "error" })`, or use `.annotate(Rpc.ParseOptions, { ... })` for an RPC.',
    },
  },
  {
    extension: "ts",
    name: "no-side-effect-in-state-updater",
    reports: {
      code: "cogwork(no-side-effect-in-state-updater)",
      message:
        "Rule: no side effect inside a React state updater. Why: React may run the updater more than once (StrictMode double-invoke, concurrent replay), so a browser-storage write here can run twice or observe stale external state. Fix: compute the next state and return it; write to storage in the event handler or effect (reuse the setter that persists + sets state).",
    },
  },
  {
    extension: "ts",
    name: "no-ternary-in-ternary-branch-function",
    reports: {
      code: "cogwork(no-ternary-in-ternary-branch-function)",
      message:
        "Rule: do not put a ternary inside a function inside a branch of another ternary. Why: the inner condition is still nested in the outer one (CODING_STANDARDS.md, Control flow), and the function only hides it from eslint/no-nested-ternary. Fix: move the inner function out of the ternary into a const with a name, and use that name in the branch.",
    },
  },
  {
    extension: "ts",
    name: "no-ternary-in-ternary-branch-function-arrow-branch",
    reports: {
      code: "cogwork(no-ternary-in-ternary-branch-function)",
      message:
        "Rule: do not put a ternary inside a function inside a branch of another ternary. Why: the inner condition is still nested in the outer one (CODING_STANDARDS.md, Control flow), and the function only hides it from eslint/no-nested-ternary. Fix: move the inner function out of the ternary into a const with a name, and use that name in the branch.",
    },
  },
  {
    extension: "tsx",
    name: "no-native-button-mismatch",
    reports: {
      code: "cogwork(no-native-button-mismatch)",
      message:
        "Rule: the render prop of a Base UI button must agree with nativeButton. Why: <Button> has nativeButton true, so a <a> removes native button semantics (form submission, Enter and Space activation) and Base UI logs a console error. Fix: render a real <button>, or keep <a> and add nativeButton={false}.",
    },
  },
  {
    extension: "tsx",
    name: "no-native-button-mismatch-button",
    reports: {
      code: "cogwork(no-native-button-mismatch)",
      message:
        "Rule: the render prop of a Base UI button must agree with nativeButton. Why: <SelectItem> has nativeButton false, so a <button> keeps native behavior while Base UI also applies its own role and aria-disabled attributes, and Base UI logs a console error. Fix: render a non-button element (div, span, a, label), or add nativeButton if the <button> is deliberate.",
    },
  },
  {
    extension: "tsx",
    name: "no-select-without-items",
    reports: {
      code: "cogwork(no-select-without-items)",
      message:
        "Rule: a Base UI Select needs an items prop for its SelectValue. Why: SelectValue renders the raw value, not the SelectItem label, so the closed trigger shows a different text than the open list. Fix: pass items={[{ value, label }]} to <Select>, or give SelectValue a children function that renders the label.",
    },
  },
  {
    count: 4,
    extension: "ts",
    name: "no-manual-tag-comparison",
    reports: {
      code: "anti-slop-effect(no-manual-tag-comparison)",
    },
  },
  {
    extension: "ts",
    name: "no-env-file-load",
    reports: {
      code: "eslint(no-restricted-properties)",
      help: "Rule: do not load an environment file into process.env. Why: cogwork resolves environment references only from the process environment the daemon was started with, so a file read at startup is a configuration source no Connection records. Fix: read the value from the daemon process environment, or record it as a Connection.",
    },
  },
  {
    extension: "ts",
    name: "no-use-effect",
    reports: {
      code: "eslint(no-restricted-imports)",
      help: "Direct useEffect() calls are not allowed. Refactor to derived state, event handlers, the key prop, or a data-fetching library. See .agents/skills/react-no-use-effect. If you must keep it, suppress inline with a reason.",
    },
  },
  {
    extension: "ts",
    name: "no-use-effect-member",
    reports: {
      code: "eslint(no-restricted-properties)",
      help: "Direct useEffect() calls are not allowed. Refactor to derived state, event handlers, the key prop, or a data-fetching library. See .agents/skills/react-no-use-effect. If you must keep it, suppress inline with a reason.",
    },
  },
];

const pluginName = cogworkPlugin.meta.name;
const enabledRules = Object.fromEntries(
  Object.entries(oxlintConfig.rules).filter(([rule]) => rule.startsWith(`${pluginName}/`)),
);
const restrictedRules = Object.fromEntries(
  Object.entries(oxlintConfig.rules).filter(([rule]) => rule.startsWith("no-restricted-")),
);
const useEffectScope = oxlintConfig.overrides.find((override) => "no-restricted-imports" in override.rules);
const tagComparisonRule = "anti-slop-effect/no-manual-tag-comparison";
const oxlintRun = lintFixturesWithOxlint({
  jsPlugins: [
    ...oxlintConfig.jsPlugins.map((plugin) => path.resolve(repoRoot, plugin)),
    antiSlopConfig.jsPlugins.find((plugin) => plugin.name === "anti-slop-effect"),
  ],
  plugins: ["import"],
  rules: {
    ...enabledRules,
    ...restrictedRules,
    ...useEffectScope.rules,
    "import/no-cycle": oxlintConfig.rules["import/no-cycle"],
    [tagComparisonRule]: antiSlopConfig.rules[tagComparisonRule],
  },
});
const testedCodes = new Set(oxlintRuleCases.map((ruleCase) => ruleCase.reports.code));
const matchesReport = (reports) => (diagnostic) =>
  Object.entries(reports).every(([key, value]) => diagnostic[key] === value);

const ruleCode = (name) => `${pluginName}(${name})`;
const messageTemplate = (template) =>
  new RegExp(
    `^${template
      .split(/\{\{\s*\w+\s*\}\}/)
      .map(RegExp.escape)
      .join(".+")}$`,
  );

test("every Oxlint plugin rule is enabled and has fixtures", () => {
  const unclaimed = Object.keys(cogworkPlugin.rules).filter(
    (name) =>
      !(`${pluginName}/${name}` in enabledRules) ||
      !oxlintRuleCases.some((rule) => rule.reports.code === ruleCode(name)),
  );

  assert.deepEqual(unclaimed, []);
});

test("every message an Oxlint plugin rule registers belongs to a tested rule", () => {
  const untested = Object.entries(cogworkPlugin.rules).flatMap(([name, rule]) =>
    Object.values(rule.meta?.messages ?? {})
      .filter(
        (message) =>
          !oxlintRuleCases.some(
            (ruleCase) =>
              ruleCase.reports.code === ruleCode(name) &&
              messageTemplate(message).test(ruleCase.reports.message),
          ),
      )
      .map((message) => ({ name, message })),
  );

  assert.deepEqual(untested, []);
});

for (const ruleCase of oxlintRuleCases) {
  const fixturePath = (example) => path.join(fixtureRoot, ruleCase.name, `${example}.${ruleCase.extension}`);
  const diagnosticsFor = (example) => oxlintRun.diagnosticsByFile.get(fixturePath(example)) ?? [];

  test(`${ruleCase.name} catches its prohibited pattern ${ruleCase.decisionRows ?? ""}`.trimEnd(), () => {
    const reported = diagnosticsFor("invalid-example").filter(matchesReport(ruleCase.reports));

    assert.deepEqual(
      reported.map((diagnostic) => diagnostic.severity),
      Array(ruleCase.count ?? 1).fill("error"),
      oxlintRun.output,
    );
  });

  test(`${ruleCase.name} allows its supported alternative`, () => {
    assert.ok(existsSync(fixturePath("valid-example")));
    assert.deepEqual(
      diagnosticsFor("valid-example").filter((diagnostic) => testedCodes.has(diagnostic.code)),
      [],
      oxlintRun.output,
    );
  });
}

const restrictedImportCases = [
  {
    folder: "module-imports",
    refused: 5,
    decisionRows: "[CS-21, CS-30]",
    rules: moduleImportOverrides(["chat-queue"])[0].rules,
  },
  { folder: "unlisted-folder", refused: 1, decisionRows: "[CS-21]", rules: unlistedFolderOverride.rules },
  {
    folder: "source-fixtures-import",
    refused: 1,
    decisionRows: "[CS-23]",
    rules: sourceImportOverride.rules,
  },
];

const isRestrictedImport = (diagnostic) => diagnostic.code === "eslint(no-restricted-imports)";

for (const { folder, refused, decisionRows, rules } of restrictedImportCases) {
  const run = lintFixturesWithOxlint({ rules });
  const restrictedImportsIn = (example) =>
    (run.diagnosticsByFile.get(path.join(fixtureRoot, folder, `${example}.ts`)) ?? []).filter(
      isRestrictedImport,
    );

  test(`${folder} refuses each restricted import ${decisionRows}`, () => {
    assert.equal(restrictedImportsIn("invalid-example").length, refused, run.output);
  });

  test(`${folder} allows its supported alternative`, () => {
    assert.deepEqual(restrictedImportsIn("valid-example"), [], run.output);
  });
}

test("[CS-23] the import rule of a module leaves out a test file and a fixtures file", () => {
  const folder = "packages/engine/src/chat-queue";
  const importFromHigherLayer = 'import { runOf } from "../runs/run";\n\nexport const value = runOf;\n';
  const run = lintFilesWithOxlint(
    { overrides: moduleImportOverrides(["chat-queue"]) },
    {
      [`${folder}/queue.ts`]: importFromHigherLayer,
      [`${folder}/queue.test.ts`]: importFromHigherLayer,
      [`${folder}/queue-fixtures.ts`]: importFromHigherLayer,
    },
  );

  assert.deepEqual(
    run.diagnostics.filter(isRestrictedImport).map(({ filename }) => filename),
    [`${folder}/queue.ts`],
    run.output,
  );
});
