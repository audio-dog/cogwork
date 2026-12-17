// PROTOTYPE, not for a pull request. What each case of `real-cursor.mjs` uses: the log of the
// case (`out/<case>.log`, with no token and no API key), the checks, the daemon of the probe, the
// folders of the run, and the Cursor credential.
import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { Agent, setGlobalDispatcher } from "undici";

import { control } from "../client/mcp-client.mjs";
import { readCredential } from "./cursor-credential.mjs";

// The `fetch` of Node.js stops a request that gets no response header in 300 seconds. The endpoint
// sends the header of a `tools/call` response when the Tool ends. On route T the adapter (this
// process) holds that request open, so this process sets no time limit. In the real daemon the
// adapter calls the Tool host in the same process, and this HTTP request does not exist.
setGlobalDispatcher(new Agent({ headersTimeout: 0, bodyTimeout: 0 }));

const here = fileURLToPath(new URL(".", import.meta.url));
const DAEMON_PROGRAM = fileURLToPath(new URL("../endpoint/daemon.ts", import.meta.url));
/** The port of the Cursor driver. `COGWORK_PROBE_PORT=0` takes a free port. */
const DEFAULT_PORT = 47733;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- The log ---

const t0 = Date.now();
const secrets = new Set();
const checks = [];
let logFile;

/** A value that must not be in a log. `redact` replaces it. */
export const secret = (value) => {
  if (typeof value === "string" && value.length > 0) secrets.add(value);
  return value;
};
const redact = (text) => {
  let safe = text;
  for (const value of secrets) safe = safe.split(value).join("(secret)");
  return safe;
};
/** JSON with no long string (an image as base64), no bigint and no bytes. */
export const json = (value, maxString = 1500) =>
  JSON.stringify(value, (_key, item) => {
    if (typeof item === "bigint") return item.toString();
    if (item instanceof Uint8Array) return `(${item.length} bytes)`;
    if (typeof item === "string" && item.length > maxString) {
      return `${item.slice(0, 80)}...(${item.length} characters)`;
    }
    return item;
  });
const textOf = (part) => (typeof part === "string" ? part : json(part));

export function log(...parts) {
  const seconds = ((Date.now() - t0) / 1000).toFixed(1).padStart(6);
  const line = redact(`[${seconds}s] ${parts.map(textOf).join(" ")}`);
  console.log(line);
  if (logFile) appendFileSync(logFile, `${line}\n`);
}

/** A line with no time before it: a line that a parent driver reads. */
export function raw(line) {
  const safe = redact(line);
  console.log(safe);
  if (logFile) appendFileSync(logFile, `${safe}\n`);
}

/** One check of the case. The line starts with `CHECK ok` or `CHECK FAILED`. */
export function check(passed, fact, detail) {
  checks.push({ passed: Boolean(passed), fact });
  log(`CHECK ${passed ? "ok    " : "FAILED"} ${fact}${detail === undefined ? "" : ` :: ${textOf(detail)}`}`);
  return Boolean(passed);
}

// --- The daemon of the probe ---

/** Start `endpoint/daemon.ts` as a child process of this driver. */
export async function startDaemon(port) {
  const child = spawn(process.execPath, [DAEMON_PROGRAM], {
    env: { ...process.env, COGWORK_PROBE_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const exited = new Promise((resolve) => child.on("close", (code, signal) => resolve({ code, signal })));
  // The daemon must not live longer than this driver.
  process.on("exit", () => child.kill("SIGKILL"));
  let output = "";
  const origin = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`The daemon did not start: ${output.slice(-400)}`)),
      30_000,
    );
    const read = (chunk) => {
      output += chunk;
      const match = /LISTENING (\S+)/.exec(output);
      if (!match) return;
      clearTimeout(timer);
      resolve(match[1]);
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    void exited.then(() => reject(new Error(`The daemon ended at its start: ${output.slice(-400)}`)));
  });
  child.stderr.on("data", (chunk) => log("DAEMON stderr", String(chunk).slice(0, 400)));
  return {
    origin,
    pid: child.pid,
    owned: true,
    /** SIGKILL: the daemon gets no time to close a connection. */
    async kill() {
      child.kill("SIGKILL");
      return exited;
    },
  };
}

// --- The case ---

/**
 * Start a case: the log, the credential, the daemon, and the folders of the run.
 * With `ORIGIN` in the environment, the case uses that daemon and starts none.
 */
export async function startCase(name, { needsOwnDaemon = false } = {}) {
  mkdirSync(join(here, "out"), { recursive: true });
  logFile = join(here, "out", `${name}.log`);
  writeFileSync(logFile, "");
  const credential = await readCredential();
  if (!credential) {
    log("NOT RUN: Cursor is not signed in. Run `node cursor-credential.mjs sign-in`.");
    process.exit(2);
  }
  secret(credential.apiKey);
  if (needsOwnDaemon && process.env.ORIGIN) {
    log(`NOT RUN: the case ${name} stops its daemon. Run it with no ORIGIN.`);
    process.exit(2);
  }
  const port = Number(process.env.COGWORK_PROBE_PORT ?? DEFAULT_PORT);
  const daemon = process.env.ORIGIN ? { origin: process.env.ORIGIN, owned: false } : await startDaemon(port);
  const sdkVersion = JSON.parse(
    readFileSync(join(here, "node_modules/@cursor/sdk/package.json"), "utf8"),
  ).version;
  const context = {
    name,
    daemon,
    origin: daemon.origin,
    port: Number(new URL(daemon.origin).port),
    control: control(daemon.origin),
    credential,
    model: process.env.CURSOR_MODEL ?? "default",
    sdkVersion,
    work: realpathSync(mkdtempSync(join(tmpdir(), "cogwork-endpoint-cursor-"))),
    state: realpathSync(mkdtempSync(join(tmpdir(), "cogwork-endpoint-cursor-state-"))),
    /** A thread id that no other run of a case has. */
    thread: (label = "") => `cursor-${name}${label}-${Math.random().toString(36).slice(2, 8)}`,
    /** The records of the Tool host for one thread, for the log. */
    async records(thread) {
      const all = await context.control.records();
      return all
        .filter((record) => record.thread === thread)
        .map(({ at: _at, harness: _harness, ...record }) => record);
    },
  };
  log(
    `case ${name}, @cursor/sdk ${sdkVersion}, model ${context.model}, credential method ${credential.method}, ` +
      `daemon ${daemon.origin} (${daemon.owned ? `started by this driver, pid ${daemon.pid}` : "from ORIGIN"}), ` +
      `Node.js ${process.version}, ran with no session of @tanstack/ai-harness`,
  );
  return context;
}

/** Log the records of the Tool host for one thread, and return them. */
export async function logRecords(context, thread, label = "") {
  const records = await context.records(thread);
  log(`RECORDS of the Tool host for the thread ${thread}${label ? ` (${label})` : ""}: ${records.length}`);
  for (const record of records) log("  RECORD", record);
  return records;
}

/** End the case: the result line, and a check that the log has no secret. */
export async function endCase(context, summary = {}) {
  if (context.daemon.owned) await context.daemon.kill();
  const text = readFileSync(logFile, "utf8");
  check(
    [...secrets].every((value) => !text.includes(value)),
    `the log has no token and no API key (${secrets.size} secret values checked)`,
  );
  const failed = checks.filter((item) => !item.passed).map((item) => item.fact);
  log("SUMMARY", { case: context.name, ...summary });
  log(
    `RESULT ${context.name}: ${failed.length === 0 ? "passed" : "FAILED"} (${checks.length} checks` +
      `${failed.length === 0 ? "" : `, ${failed.length} failed: ${failed.join(" | ")}`})`,
  );
  // The SDK and the daemon can keep handles open.
  process.exit(failed.length === 0 ? 0 : 1);
}
