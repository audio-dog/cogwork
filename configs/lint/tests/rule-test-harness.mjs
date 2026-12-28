import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

const lintRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const fixtureRoot = path.join(lintRoot, "tests", "fixtures");
export const repoRoot = path.resolve(lintRoot, "../..");

export const trackedFiles = (pathspec) =>
  execFileSync("git", ["ls-files", pathspec], { cwd: repoRoot, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);

const resolveOxlintBin = () =>
  path.resolve(path.dirname(require.resolve("oxlint/package.json")), "bin", "oxlint");

export const lintFixturesWithOxlint = (config) => {
  const tempDirectory = mkdtempSync(path.join(tmpdir(), "cogwork-oxlint-rules-"));
  const configPath = path.join(tempDirectory, ".oxlintrc.json");
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");

  try {
    const result = spawnSync(
      process.execPath,
      [resolveOxlintBin(), `--config=${configPath}`, "--format=json", fixtureRoot],
      { cwd: lintRoot, encoding: "utf8" },
    );
    const { diagnostics } = JSON.parse(result.stdout);

    return {
      diagnosticsByFile: Map.groupBy(diagnostics, (diagnostic) =>
        path.resolve(lintRoot, diagnostic.filename),
      ),
      output: `${result.stdout}${result.stderr}`,
    };
  } finally {
    rmSync(tempDirectory, { force: true, recursive: true });
  }
};
