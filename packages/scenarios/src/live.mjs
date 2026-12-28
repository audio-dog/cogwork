import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { findLiveHarness, harnesses, usageLimitIn } from "./live-harness.mjs";
import { buildLiveResult, liveRunRefusal, resultEntryOf, withResultEntry } from "./live-run.ts";
import { readReport } from "./prove-reporter.mjs";

const scenarios = path.resolve(import.meta.dirname, "..");
const repository = path.resolve(scenarios, "../..");
const liveDirectory = path.join(scenarios, ".live");
const resultsFolder = path.join(repository, "docs/decisions/results");
const rowsFolder = path.join(repository, "docs/decisions/rows");

const git = (...args) => execFileSync("git", args, { cwd: repository, encoding: "utf8" }).trim();

const playJourney = async (scenario, harness, output) => {
  const reportFile = path.join(output, "report.json");
  const playwrightOutput = path.join(output, "playwright");
  const reporters = `list,${path.join(import.meta.dirname, "prove-reporter.mjs")}`;
  spawnSync(
    "pnpm",
    [
      "exec",
      "playwright",
      "test",
      scenario,
      "--config",
      "playwright.live.config.mjs",
      `--reporter=${reporters}`,
      "--output",
      playwrightOutput,
    ],
    {
      cwd: scenarios,
      env: { ...process.env, COGWORK_LIVE_HARNESS: harness, COGWORK_PROVE_REPORT: reportFile },
      stdio: "inherit",
    },
  );
  return {
    report: readReport(reportFile),
    usageLimit: existsSync(playwrightOutput) ? await usageLimitIn(playwrightOutput, harness) : undefined,
  };
};

const rowsOf = async () => {
  const names = existsSync(rowsFolder) ? await readdir(rowsFolder) : [];
  const files = names.filter((name) => name.endsWith(".json"));
  const rows = await Promise.all(files.map((name) => readFile(path.join(rowsFolder, name), "utf8")));
  return rows.flatMap((text) => JSON.parse(text));
};

const writeResultEntry = async (entry) => {
  await mkdir(resultsFolder, { recursive: true });
  const file = path.join(resultsFolder, `${entry.journey}.json`);
  const entries = existsSync(file) ? JSON.parse(await readFile(file, "utf8")) : [];
  await writeFile(file, `${JSON.stringify(withResultEntry(entries, entry), null, 2)}\n`);
  return file;
};

const liveRun = async (scenario, harness) => {
  const output = path.join(liveDirectory, path.basename(scenario, ".scenario.mjs"), harness);
  // A result that an earlier run wrote must not look like the result of this run.
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  const found = await findLiveHarness(harness);
  const run = {
    journey: path.relative(repository, scenario),
    harness,
    cliVersion: found.harness?.cliVersion,
    commit: git("rev-parse", "HEAD"),
    // The entries that a run writes are not a change of the code under test.
    uncommittedChanges: git("status", "--porcelain", "--", ".", ":(exclude)docs/decisions/results") !== "",
    date: new Date().toISOString(),
  };
  const outcome = "notRun" in found ? found : await playJourney(scenario, harness, output);
  const { exitCode, result } = buildLiveResult(run, outcome, (picture) => path.relative(output, picture));
  const resultFile = path.join(output, "result.json");
  writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
  const entry = resultEntryOf(run, outcome, await rowsOf());
  const entryFile = entry === undefined ? undefined : await writeResultEntry(entry);
  console.log(
    [
      "",
      `Live run of ${result.journey} on ${harness}: ${result.status}`,
      ...(result.reason === undefined ? [] : [result.reason]),
      `The result is in ${resultFile}`,
      entryFile === undefined
        ? 'No entry in docs/decisions/results. "The result" in packages/scenarios/live-run.md says when a run writes none.'
        : `The entry is in ${entryFile}`,
    ].join("\n"),
  );
  return exitCode;
};

const main = async () => {
  // Not strict: an option that the command does not know must stop it with exit code 3, and not
  // with the exit code of a failed journey.
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    strict: false,
    options: { harness: { type: "string" } },
  });
  const known = Object.keys(harnesses);
  const scenario = path.resolve(repository, positionals[0] ?? "");
  const isScenarioFile = scenario.endsWith(".scenario.mjs") && existsSync(scenario);
  const refusal = isScenarioFile
    ? liveRunRefusal(process.env, values.harness, known)
    : `Usage: pnpm scenarios:live <scenario file from the repository root> --harness <${known.join(" | ")}>`;
  if (refusal !== undefined) {
    console.error(refusal);
    return 3;
  }
  return liveRun(scenario, values.harness);
};

process.exitCode = await main();
