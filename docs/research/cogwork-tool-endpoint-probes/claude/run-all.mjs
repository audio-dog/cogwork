// PROTOTYPE, not for a pull request. It runs each case of `real-claude.mjs`, one after the other
// (each case starts its own daemon on the same port), and prints one line for each case. The full
// output of a case is in `out/<case>.log`.
//
//   node run-all.mjs            each case
//   node run-all.mjs C1 C5      only these cases
//
// The case `concurrent` is not here: it needs `ORIGIN` (a daemon that the three Harnesses share).
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const all = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11"];
const wanted = process.argv.slice(2);
const cases = wanted.length > 0 ? wanted : all;

function run(which) {
  return new Promise((done) => {
    const { ORIGIN: _origin, ...env } = process.env;
    const child = spawn(process.execPath, [join(here, "real-claude.mjs"), which], {
      cwd: here,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let last = "";
    let blocked = "";
    const take = (chunk) => {
      const text = String(chunk);
      last = /RESULT [A-Z]+ .*/.exec(text)?.[0] ?? last;
      blocked = /PREFLIGHT BLOCKED: .*/.exec(text)?.[0] ?? blocked;
    };
    child.stdout.on("data", take);
    child.stderr.on("data", take);
    child.on("exit", (code) => {
      console.log(`${which.padEnd(4)} exit ${code}  ${last}${blocked ? `  [${blocked}]` : ""}`);
      done(code);
    });
  });
}

const codes = [];
for (const which of cases) codes.push(await run(which));
process.exit(codes.every((code) => code === 0) ? 0 : 1);
