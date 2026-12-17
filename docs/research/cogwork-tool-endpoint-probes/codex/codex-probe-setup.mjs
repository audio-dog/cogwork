// PROTOTYPE, not for a pull request. What each case of `real-codex.mjs` uses: the log of the case,
// the removal of each token from each logged text, the daemon of the probe, and the assertions.
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { control } from "../client/mcp-client.mjs";

export const which = process.argv[2];
export const here = dirname(fileURLToPath(import.meta.url));
const probes = resolve(here, "..");
const node = resolve(here, "../../../../node_modules/.bin/node");

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// --- The log: stdout and `out/<case>.log`. No token goes into it. ---
const secrets = new Set();
/** Each token that the driver gets goes here, so that no logged text has it. */
export const hide = (token) => {
  if (typeof token === "string" && token.length > 0) secrets.add(token);
  return token;
};
export const safe = (text) => {
  let out = String(text);
  for (const secret of secrets) out = out.replaceAll(secret, "(token, not logged)");
  return (
    out
      .replace(/Bearer [0-9A-Za-z._~+/=-]{8,}/g, "Bearer (token, not logged)")
      // A long base64 text (an image) as its length.
      .replace(/[A-Za-z0-9+/]{240,}={0,2}/g, (data) => `(base64, ${data.length} chars)`)
  );
};
mkdirSync(join(here, "out"), { recursive: true });
const logFile = join(here, "out", `${process.env.LOG_NAME ?? which}.log`);
const t0 = Date.now();
export const at = (ms = Date.now()) => Number(((ms - t0) / 1000).toFixed(1));
if (which) writeFileSync(logFile, "");
export const log = (...parts) => {
  const line = safe(
    `[${at()}s] ${parts.map((part) => (typeof part === "string" ? part : JSON.stringify(part))).join(" ")}`,
  );
  console.log(line);
  if (which) appendFileSync(logFile, `${line}\n`);
};
/** One line with no time, for a line that a second program reads. */
export const print = (text) => {
  const line = safe(text);
  console.log(line);
  if (which) appendFileSync(logFile, `${line}\n`);
};
export const short = (value, max = 400) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text === undefined || text.length <= max ? text : `${text.slice(0, max)}…(${text.length} chars)`;
};

// --- The run ---
export const realCodex = process.env.CODEX ?? execFileSync("which", ["codex"], { encoding: "utf8" }).trim();
export const cliVersion = execFileSync(realCodex, ["--version"], { encoding: "utf8" }).trim();
/** The working folder of the Codex threads of this run. It is empty. */
export const work = realpathSync(mkdtempSync(join(tmpdir(), "cogwork-endpoint-codex-")));
// The smallest model of the catalog of this machine that passed each case.
export const MODEL = process.env.MODEL ?? "gpt-6-luna";
export const EFFORT = process.env.EFFORT ?? "low";

/** The Tools of a Codex thread that owes no result (README: `ask-person` is in a Codex thread). */
export const codexTools = [
  "thread-read",
  "thread-attachment",
  "thread-mark",
  "thread-start",
  "ask-person",
  "wait-seconds",
  "fail-with-retry",
  "outside-write",
];

// --- The daemon of the probe ---
const PORT = process.env.PORT ?? "47732";

/**
 * The daemon. With `ORIGIN`, the driver uses that running daemon and starts none. Else it starts
 * `endpoint/daemon.ts` as a child process. `lines` has each line of its stdout (the HTTP lines).
 */
export async function startDaemon() {
  const daemon = {
    origin: process.env.ORIGIN,
    owned: process.env.ORIGIN === undefined,
    lines: [],
    child: undefined,
  };
  const start = () =>
    new Promise((ready, failed) => {
      const child = spawn(node, [join(probes, "endpoint/daemon.ts")], {
        cwd: probes,
        env: { ...process.env, COGWORK_PROBE_PORT: PORT },
        stdio: ["ignore", "pipe", "pipe"],
      });
      daemon.child = child;
      let buffer = "";
      const onText = (chunk) => {
        buffer += chunk;
        for (let end = buffer.indexOf("\n"); end >= 0; end = buffer.indexOf("\n")) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 1);
          const listening = /^LISTENING (\S+)/.exec(line);
          if (listening) {
            daemon.origin = listening[1];
            ready();
          } else if (line.trim() !== "")
            daemon.lines.push({ at: at(), line: line.replace(/^\[[\d:.]+\] /, "") });
        }
      };
      child.stdout.setEncoding("utf8").on("data", onText);
      child.stderr.setEncoding("utf8").on("data", onText);
      child.once("exit", (code, signal) => {
        log(`DAEMON ended (pid ${child.pid}, code ${code}, signal ${signal})`);
        failed(new Error("The daemon ended before it listened."));
      });
    });
  daemon.start = async () => {
    if (!daemon.owned) throw new Error("This case stops the daemon: it cannot run with ORIGIN.");
    await start();
    log(`DAEMON started as a child process (pid ${daemon.child.pid}): ${daemon.origin}`);
  };
  daemon.kill = async () => {
    if (!daemon.owned) throw new Error("This case stops the daemon: it cannot run with ORIGIN.");
    const { child } = daemon;
    const ended = new Promise((done) => child.once("exit", done));
    child.kill("SIGKILL");
    await ended;
  };
  /** The HTTP lines of the daemon after the index `from`, as counts of `<method> <path> <status>`. */
  daemon.http = (from = 0) => {
    const counts = {};
    for (const { line } of daemon.lines.slice(from)) {
      const hit = /'http\.method': '(\w+)', 'http\.url': '([^']+)', 'http\.status': (\d+)/.exec(line);
      if (!hit || hit[2] === "/control") continue;
      const key = `${hit[1]} ${hit[2]} ${hit[3]}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  };
  if (daemon.owned) await daemon.start();
  else log(`DAEMON of ORIGIN (the driver starts none): ${daemon.origin}`);
  daemon.control = control(daemon.origin);
  return daemon;
}

// --- The assertions of a case ---
export const assertions = [];
/** Assert a value at one step of a case. A failed assertion is a finding: the case goes on. */
export function expect(step, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  assertions.push({ step, ok });
  log(
    `ASSERT ${ok ? "ok" : "FAILED"}: ${step}: ${short(actual, 300)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`,
  );
  return ok;
}

export async function waitFor(label, test, ms) {
  const until = Date.now() + ms;
  for (;;) {
    const value = await test();
    if (value) return value;
    if (Date.now() > until) {
      log(`TIMEOUT after ${ms / 1000} s: ${label}`);
      return undefined;
    }
    await sleep(200);
  }
}

/** One record of the Tool host, as one log line. */
export const recordLine = ({
  thread,
  process: of,
  tool,
  input,
  meta,
  callId,
  protocolVersion,
  client,
  handling,
  ok,
  millis,
}) =>
  JSON.stringify({
    thread,
    process: of,
    tool,
    input,
    handling,
    ok,
    millis,
    callId,
    protocolVersion,
    client,
    meta,
  });
