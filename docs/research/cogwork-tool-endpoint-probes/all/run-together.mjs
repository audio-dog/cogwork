// PROTOTYPE, not for a pull request. Case 1 of the ticket: one endpoint serves a Claude Code
// process, a Codex process and a Cursor process at the same time.
//
//   node all/run-together.mjs      the output is also in all/out/together.log
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { control } from "../client/mcp-client.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const probes = resolve(here, "..");
const node = resolve(probes, "../../../node_modules/.bin/node");

// Claude Code reads the sign-in of its host from the environment. With the variables of a parent
// Claude Code session, the CLI of the probe reports "Not logged in".
const { HOME, PATH, USER, TMPDIR } = process.env;
const ownSignIn = { HOME, PATH, USER, TMPDIR };

const drivers = [
  { harness: "claude", script: "real-claude.mjs", env: ownSignIn },
  { harness: "codex", script: "real-codex.mjs", env: process.env },
  { harness: "cursor", script: "real-cursor.mjs", env: process.env },
];

const startDaemon = () =>
  new Promise((ready, failed) => {
    const child = spawn(node, [join(probes, "endpoint/daemon.ts")], {
      cwd: probes,
      env: { ...process.env, COGWORK_PROBE_PORT: "0" },
      stdio: ["ignore", "pipe", "ignore"],
    });
    const chunks = [];
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      chunks.push(chunk);
      const listening = /LISTENING (\S+)/.exec(chunks.join(""));
      if (listening) ready({ origin: listening[1], stop: () => child.kill("SIGKILL") });
    });
    child.once("exit", () => failed(new Error("The daemon ended before it listened.")));
  });

const runDriver = ({ harness, script, env }, origin) =>
  new Promise((done) => {
    const child = spawn(node, [join(probes, harness, script), "concurrent"], {
      cwd: join(probes, harness),
      env: { ...env, ORIGIN: origin },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const chunks = [];
    child.stdout.setEncoding("utf8").on("data", (chunk) => chunks.push(chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk) => chunks.push(chunk));
    child.once("exit", (code) => {
      const line = /CONCURRENT-RESULT (\{.*\})/.exec(chunks.join(""))?.[1];
      done({ harness, code, result: line ? JSON.parse(line) : undefined });
    });
  });

const windowOf = (record) => ({ from: record.at, to: record.at + record.millis });

const summaryOf = (harness, records) => {
  const mine = records.filter((record) => record.harness === harness);
  const wait = mine.find((record) => record.tool === "wait-seconds");
  return {
    harness,
    threads: [...new Set(mine.map((record) => record.thread))],
    client: mine[0]?.client,
    protocolVersion: mine[0]?.protocolVersion,
    calls: mine.map((record) => `${record.tool} ${record.handling} ok=${record.ok} ${record.millis} ms`),
    wait: wait ? windowOf(wait) : undefined,
  };
};

const daemon = await startDaemon();
const lines = [`DAEMON one endpoint at ${daemon.origin}/mcp for the three Harnesses`];
const exits = await Promise.all(drivers.map((driver) => runDriver(driver, daemon.origin)));
const records = await control(daemon.origin).records();
daemon.stop();

const summaries = drivers.map(({ harness }) => summaryOf(harness, records));
const waits = summaries.flatMap((summary) => summary.wait ?? []);
const sharedMillis = Math.min(...waits.map((wait) => wait.to)) - Math.max(...waits.map((wait) => wait.from));
const allThreads = summaries.flatMap((summary) => summary.threads);

const checks = [
  ["each driver passed its own checks", exits.every((exit) => exit.code === 0)],
  [
    "the Tool host recorded calls of the three Harnesses",
    summaries.every((summary) => summary.calls.length > 0),
  ],
  ["each Harness process has its own thread", new Set(allThreads).size === allThreads.length],
  ["the three `wait-seconds` calls ran at the same time", waits.length === 3 && sharedMillis > 0],
];

lines.push(
  ...exits.map((exit) => `DRIVER ${exit.harness} exit code ${exit.code}: ${JSON.stringify(exit.result)}`),
  ...summaries.map((summary) => `RECORDS ${JSON.stringify(summary)}`),
  `OVERLAP ${waits.length} \`wait-seconds\` calls ran, and they were open together for ${sharedMillis} ms`,
  ...checks.map(([name, pass]) => `CHECK ${pass ? "pass" : "FAIL"}: ${name}`),
  `RESULT ${checks.every(([, pass]) => pass) ? "PASSED" : "FAILED"}`,
);

mkdirSync(join(here, "out"), { recursive: true });
writeFileSync(join(here, "out/together.log"), `${lines.join("\n")}\n`);
console.log(lines.join("\n"));
process.exit(checks.every(([, pass]) => pass) ? 0 : 1);
