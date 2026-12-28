import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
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

const inTemporaryFolder = (action) => {
  // Oxlint matches `overrides` against the real path, and the temporary folder of macOS is a symlink.
  const folder = realpathSync(mkdtempSync(path.join(tmpdir(), "cogwork-oxlint-rules-")));
  try {
    return action(folder);
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
};

const runOxlint = ({ config, configFolder, cwd, target }) => {
  const configPath = path.join(configFolder, ".oxlintrc.json");
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  const result = spawnSync(
    process.execPath,
    [resolveOxlintBin(), `--config=${configPath}`, "--format=json", target],
    { cwd, encoding: "utf8" },
  );

  return {
    diagnostics: JSON.parse(result.stdout).diagnostics,
    output: `${result.stdout}${result.stderr}`,
  };
};

export const lintFixturesWithOxlint = (config) =>
  inTemporaryFolder((configFolder) => {
    const { diagnostics, output } = runOxlint({ config, configFolder, cwd: lintRoot, target: fixtureRoot });

    return {
      diagnosticsByFile: Map.groupBy(diagnostics, ({ filename }) => path.resolve(lintRoot, filename)),
      output,
    };
  });

export const lintFilesWithOxlint = (config, files) =>
  inTemporaryFolder((folder) => {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
      writeFileSync(path.join(folder, file), text, "utf8");
    }

    return runOxlint({ config, configFolder: folder, cwd: folder, target: "." });
  });
