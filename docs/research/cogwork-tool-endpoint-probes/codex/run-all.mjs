// PROTOTYPE, not for a pull request. Runs each case of `real-codex.mjs` and prints one line for
// each one. The full output of a case is in `out/<case>.log`.
//
//   node run-all.mjs                      each case
//   node run-all.mjs c2 c5                the named cases, one after the other
//   node run-all.mjs --together c9b c9c   the named cases at the same time, against one daemon
//
// A case that runs alone starts its own daemon on the port 47732. The cases c9b and c9c wait
// longer than 300 seconds each. They run at the same time, against one daemon that this script
// starts on a free port, while the other cases run.
import { spawn } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const node = resolve(here, "../../../../node_modules/.bin/node");

const alone = [
  "c1",
  "c1-tap",
  "c1-direct",
  "c1-env",
  "c2",
  "c2-no-token",
  "c3",
  "c3-direct",
  "c4",
  "c5",
  "c6",
  "c7",
  "c7-decline",
  "c7-plan",
  "c7-approve",
  "c8",
  "c9a",
  "c9a-default",
  "c9d",
  "c10a",
  "c10b",
  "c11",
];
const together = ["c9b", "c9c", "concurrent"];

/** Run one case. The line of the result is the `CASE-RESULT` line of the driver. */
const run = (name, env = {}) =>
  new Promise((done) => {
    const startedAt = Date.now();
    const child = spawn(node, [join(here, "real-codex.mjs"), name], {
      cwd: here,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => (output += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk) => (output += chunk));
    child.once("exit", (code) => {
      const result = /CASE-RESULT (\{.*\})/.exec(output)?.[1];
      const failed = result ? JSON.parse(result).failed : ["the driver printed no result"];
      const seconds = Math.round((Date.now() - startedAt) / 1000);
      console.log(
        `${name.padEnd(11)} ${code === 0 ? "PASS" : "FAIL"} ${String(seconds).padStart(4)} s  out/${name}.log${failed.length > 0 ? `  failed: ${failed.join("; ")}` : ""}`,
      );
      done(code === 0);
    });
  });

/** Start a daemon on a free port for the cases that run at the same time. */
const startDaemon = () =>
  new Promise((ready, failed) => {
    const child = spawn(node, [resolve(here, "../endpoint/daemon.ts")], {
      cwd: resolve(here, ".."),
      env: { ...process.env, COGWORK_PROBE_PORT: "0" },
      stdio: ["ignore", "pipe", "ignore"],
    });
    let output = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      output += chunk;
      const listening = /LISTENING (\S+)/.exec(output);
      if (listening) ready({ origin: listening[1], stop: () => child.kill("SIGKILL") });
    });
    child.once("exit", () => failed(new Error("The daemon ended before it listened.")));
  });

async function runTogether(names) {
  if (names.length === 0) return [];
  const daemon = await startDaemon();
  console.log(`(at the same time, against one daemon at ${daemon.origin}: ${names.join(", ")})`);
  const results = await Promise.all(names.map((name) => run(name, { ORIGIN: daemon.origin })));
  daemon.stop();
  return results;
}

async function runAlone(names) {
  const results = [];
  for (const name of names) results.push(await run(name));
  return results;
}

const args = process.argv.slice(2);
const named = args.filter((arg) => arg !== "--together");
const results = args.includes("--together")
  ? await runTogether(named)
  : named.length > 0
    ? await runAlone(named)
    : (await Promise.all([runTogether(together), runAlone(alone)])).flat();
const failures = results.filter((passed) => !passed).length;
console.log(failures === 0 ? "Each case passed." : `${failures} of ${results.length} cases did not pass.`);
process.exit(failures === 0 ? 0 : 1);
