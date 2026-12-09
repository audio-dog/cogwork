// Runs one scenario on a base commit and on a head commit. It exits with 0 only when the scenario
// fails on the base and passes on the head. See packages/scenarios/AGENTS.md.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { buildProof, readSide } from "./proof.ts";

const scenarios = path.resolve(import.meta.dirname, "..");
const repository = path.resolve(scenarios, "../..");
const proveDirectory = path.join(scenarios, ".prove");

const git = (...args) => execFileSync("git", args, { cwd: repository, encoding: "utf8" }).trim();

const run = (command, args, cwd, env = process.env) =>
  spawnSync(command, args, { cwd, env, stdio: "inherit" }).status;

const mustRun = (command, args, cwd) => {
  const status = run(command, args, cwd);
  if (status !== 0) throw new Error(`\`${command} ${args.join(" ")}\` exited with ${status} in ${cwd}`);
};

const removeWorktree = (worktree) => {
  spawnSync("git", ["worktree", "remove", "--force", worktree], { cwd: repository });
  spawnSync("git", ["worktree", "prune"], { cwd: repository });
};

/** Gives `runIn` a checkout of `sha`: this one when it is at that commit with no change, or a worktree. */
const withCheckout = (sha, runIn) => {
  const clean = git("status", "--porcelain", "--untracked-files=no") === "";
  if (clean && git("rev-parse", "HEAD") === sha) return runIn(repository);
  // The worktree is adjacent to this checkout, so the tools resolve as they do here.
  const worktree = `${repository}-scenario-${sha.slice(0, 10)}`;
  removeWorktree(worktree);
  try {
    mustRun("git", ["worktree", "add", "--quiet", "--detach", "--force", worktree, sha], repository);
    mustRun("pnpm", ["install", "--frozen-lockfile"], worktree);
    return runIn(worktree);
  } finally {
    removeWorktree(worktree);
  }
};

const readReport = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
};

const runSide = (side, revision, scenario) => {
  const sha = git("rev-parse", "--verify", `${revision}^{commit}`);
  const output = path.join(proveDirectory, side);
  const reportFile = path.join(output, "report.json");
  const reporters = `list,${path.join(import.meta.dirname, "prove-reporter.mjs")}`;
  withCheckout(sha, (checkout) => {
    mustRun("pnpm", ["--filter", "@cogwork/desktop", "build"], checkout);
    // The scenario and the fake CLIs come from this checkout. Only the app comes from `checkout`.
    run(
      "pnpm",
      ["exec", "playwright", "test", scenario, `--reporter=${reporters}`, "--output", output],
      scenarios,
      {
        ...process.env,
        COGWORK_SCENARIO_APP_DIR: checkout,
        COGWORK_PROVE_REPORT: reportFile,
      },
    );
  });
  return readSide(sha, readReport(reportFile));
};

const prove = (scenario, base, head) => {
  // A proof that an earlier run wrote must not look like the proof of this run.
  rmSync(proveDirectory, { recursive: true, force: true });
  mkdirSync(proveDirectory, { recursive: true });
  const proof = buildProof(runSide("base", base, scenario), runSide("head", head, scenario), (capture) =>
    path.relative(proveDirectory, capture),
  );
  writeFileSync(path.join(proveDirectory, "proof.md"), proof.markdown);
  writeFileSync(path.join(proveDirectory, "proof.json"), `${JSON.stringify(proof, null, 2)}\n`);
  console.log(`\n${proof.markdown}\nThe proof is in ${path.join(proveDirectory, "proof.md")}`);
  return proof.exitCode;
};

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { base: { type: "string" }, head: { type: "string", default: "HEAD" } },
});
const [scenario] = positionals;

if (scenario === undefined || values.base === undefined) {
  console.error(
    "Usage: pnpm scenarios:prove <scenario file from the repository root> --base <commit> [--head <commit>]",
  );
  process.exitCode = 2;
} else {
  try {
    process.exitCode = prove(path.resolve(repository, scenario), values.base, values.head);
  } catch (error) {
    // A revision that does not exist, or an install that fails, is "did not run", not "not proven".
    console.error(String(error));
    process.exitCode = 2;
  }
}
