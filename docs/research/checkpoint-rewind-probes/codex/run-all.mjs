// PROTOTYPE, not for a pull request. Runs each case of this folder against the
// real `codex app-server`, three at a time, and writes `out/<title>.log`.
//
//   node run-all.mjs                 # each run
//   node run-all.mjs case-13 raw     # the runs whose title has one of the words

import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const runs = [
  { title: "case-06-turn-diff", script: "case-06-turn-diff.mjs" },
  { title: "case-06-turn-diff-shell-apply-patch", script: "case-06-turn-diff.mjs", env: { EDIT: "shell" } },
  { title: "case-06-turn-diff-shell-compound", script: "case-06-turn-diff.mjs", env: { EDIT: "compound" } },
  { title: "raw-revert-facts", script: "raw-revert-facts.mjs" },
  { title: "case-13-rewind", script: "case-13-rewind.mjs" },
  { title: "case-17-thread-move", script: "case-17-thread-move.mjs" },
  { title: "case-17-thread-move-sigkill", script: "case-17-thread-move.mjs", env: { END: "sigkill" } },
  { title: "case-17-thread-move-turn-cwd", script: "case-17-thread-move.mjs", env: { HOW: "turn-cwd" } },
  {
    title: "case-17-thread-move-settings-update",
    script: "case-17-thread-move.mjs",
    env: { HOW: "settings" },
  },
  {
    title: "case-17-thread-move-workspace-write",
    script: "case-17-thread-move.mjs",
    env: { SANDBOX: "workspace-write" },
  },
  {
    title: "case-17-thread-move-turn-cwd-workspace-write",
    script: "case-17-thread-move.mjs",
    env: { HOW: "turn-cwd", SANDBOX: "workspace-write" },
  },
];
const words = process.argv.slice(2);
const selected = runs.filter((run) => words.length === 0 || words.some((word) => run.title.includes(word)));
mkdirSync(join(here, "out"), { recursive: true });

const runOne = (run) =>
  new Promise((done) => {
    const out = createWriteStream(join(here, "out", `${run.title}.log`));
    const child = spawn(process.execPath, [join(here, run.script)], {
      cwd: here,
      env: { ...process.env, ...run.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.pipe(out);
    child.stderr.pipe(out);
    child.on("exit", (code) => {
      console.log(`${code === 0 ? "passed" : "FAILED"} ${run.title} (exit code ${code})`);
      done(code);
    });
  });

const queue = [...selected];
const codes = [];
await Promise.all(
  [1, 2, 3].map(async () => {
    for (let run = queue.shift(); run; run = queue.shift()) codes.push(await runOne(run));
  }),
);
process.exit(codes.every((code) => code === 0) ? 0 : 1);
