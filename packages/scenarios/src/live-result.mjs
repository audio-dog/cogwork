import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { withResultEntry } from "./live-run.ts";

/**
 * The entries that a run writes are not a change of the code under test.
 *
 * @param {string} repository
 */
export const hasUncommittedChanges = (repository) =>
  execFileSync("git", ["status", "--porcelain", "--", ".", ":(exclude)docs/decisions/results"], {
    cwd: repository,
    encoding: "utf8",
  }) !== "";

/**
 * @param {string} folder
 * @param {import("./live-run.ts").ResultEntry} entry
 */
export const writeResultEntry = async (folder, entry) => {
  await mkdir(folder, { recursive: true });
  const file = path.join(folder, `${entry.journey}.json`);
  const entries = existsSync(file) ? JSON.parse(await readFile(file, "utf8")) : [];
  await writeFile(file, `${JSON.stringify(withResultEntry(entries, entry), null, 2)}\n`);
  return file;
};
