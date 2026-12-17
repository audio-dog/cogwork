// PROTOTYPE, not for a pull request. What each case of `real-claude.mjs` uses: the log (it goes to
// stdout and to `out/<case>.log`, and it never holds a token), the checks, and the daemon of the
// probe. With `ORIGIN` set, the driver uses that daemon and does not start one.
import { execFileSync, spawn } from "node:child_process";
import { createWriteStream, mkdirSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { control } from "../client/mcp-client.mjs";

export const which = process.argv[2] ?? "";
export const here = dirname(fileURLToPath(import.meta.url));
export const probeRoot = resolve(here, "..");
export const port = 47731;
export const model = process.env.MODEL ?? "haiku";
export const claudeExecutable =
  process.env.CLAUDE ?? execFileSync("which", ["claude"], { encoding: "utf8" }).trim();
export const cliVersion = execFileSync(claudeExecutable, ["--version"], { encoding: "utf8" }).trim();
export const sdkVersion = JSON.parse(
  readFileSync(join(here, "node_modules/@anthropic-ai/claude-agent-sdk/package.json"), "utf8"),
).version;
/** The working folder of each Claude Code process of this run. It is empty. */
export const work = realpathSync(mkdtempSync(join(tmpdir(), "cogwork-endpoint-claude-")));

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// --- The log ---
mkdirSync(join(here, "out"), { recursive: true });
const file = createWriteStream(join(here, "out", `${which || "none"}.log`));
const t0 = Date.now();
const at = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(6);
const secrets = new Set();
/** Each token goes through here, so that no line of the log can hold it. */
export const keepSecret = (token) => {
  secrets.add(token);
  return token;
};

// --- The access to the model ---
const settingsEnvOfThePerson = () => {
  try {
    return JSON.parse(readFileSync(join(homedir(), ".claude/settings.json"), "utf8")).env ?? {};
  } catch {
    return {};
  }
};
/**
 * The keys of the `env` block of `~/.claude/settings.json` that tell Claude Code how to reach the
 * model. The driver gives them to each Claude Code process in its environment, in memory only. It
 * loads no other setting of the person: `settingSources` stays empty.
 */
export const modelAccessEnv = Object.fromEntries(
  Object.entries(settingsEnvOfThePerson()).filter(([key]) => /^(ANTHROPIC|CLAUDE_CODE)_/.test(key)),
);
export const modelAccess =
  "ANTHROPIC_BASE_URL" in modelAccessEnv
    ? "a gateway from the settings file of the person"
    : "the sign-in of this machine";
const urlPartsOf = (value) => {
  try {
    const { host, hostname, origin } = new URL(value);
    return [host, hostname, origin];
  } catch {
    return [];
  }
};
const headerPartsOf = (value) =>
  value.split(/\r?\n/).flatMap((line) => [line, line.slice(line.indexOf(":") + 1).trim()]);
/** A part of a header that is the public name of Claude Code stays in the log: it is evidence. */
const publicNames = new Set(["claude-code", "claude_code", "Claude Code"]);
/** Each value that names the gateway or opens it, and each part of one. The longest is first. */
const gatewayValues = Object.entries(modelAccessEnv)
  .values()
  .filter(([key]) => /TOKEN|KEY|HEADERS|URL/.test(key))
  .flatMap(([, value]) => [String(value), ...urlPartsOf(String(value)), ...headerPartsOf(String(value))])
  .flatMap((part) => [part, JSON.stringify(part).slice(1, -1)])
  .filter((part) => part.length >= 6 && !publicNames.has(part))
  .toArray()
  .toSorted((a, b) => b.length - a.length);

export const redact = (text) => {
  let safe = text.replaceAll(homedir(), "<home>");
  for (const value of gatewayValues) safe = safe.replaceAll(value, "<gateway>");
  for (const secret of secrets) safe = safe.replaceAll(secret, "<token>");
  return safe;
};
const textOf = (part) => (typeof part === "string" ? part : (JSON.stringify(part) ?? "undefined"));
export const log = (...parts) => {
  const line = redact(`[${at()}s] ${parts.map(textOf).join(" ")}`);
  console.log(line);
  file.write(`${line}\n`);
};
/** One line with no time in front of it, for a program that reads the output. */
export const printLine = (text) => {
  const line = redact(text);
  console.log(line);
  file.write(`${line}\n`);
};
export const closeLog = () => new Promise((done) => file.end(done));

// --- The checks ---
export const checks = [];
/** A thing that the case expects. A failed check gives the exit code 1. */
export function check(name, isTrue, detail) {
  checks.push({ name, pass: Boolean(isTrue) });
  log(`CHECK ${isTrue ? "pass" : "FAIL"}: ${name}${detail === undefined ? "" : ` | ${textOf(detail)}`}`);
}
/** A thing that the case only reports. */
export const fact = (name, detail) =>
  log(`FACT ${name}${detail === undefined ? "" : ` | ${textOf(detail)}`}`);

export async function until(what, isTrue, timeoutMs = 60_000, stepMs = 200) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isTrue()) return true;
    await sleep(stepMs);
  }
  log(`TIMEOUT after ${timeoutMs / 1000} s: ${what}`);
  return false;
}

// --- The daemon ---
const children = new Set();
process.on("exit", () => {
  for (const child of children) child.kill("SIGKILL");
});

/**
 * Start `endpoint/daemon.ts` on the port of this driver. Each line of its stdout goes to the log,
 * but not the lines of `/control`. A line has the HTTP method, the path and the status only.
 */
export async function startDaemon() {
  const child = spawn(process.execPath, [join(probeRoot, "endpoint/daemon.ts")], {
    cwd: probeRoot,
    env: { ...process.env, COGWORK_PROBE_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.add(child);
  const listening = Promise.withResolvers();
  const http = [];
  let rest = "";
  const take = (chunk) => {
    const lines = (rest + String(chunk)).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) {
      const origin = /^LISTENING (\S+)/.exec(line)?.[1];
      if (origin) listening.resolve(origin);
      const sent = /'http\.method': '(\w+)', 'http\.url': '([^']+)', 'http\.status': (\d+)/.exec(line);
      if (sent && sent[2] === "/control") continue;
      if (sent) http.push({ method: sent[1], url: sent[2], status: Number(sent[3]) });
      log(`[daemon] ${sent ? `${sent[1]} ${sent[2]} -> ${sent[3]}` : line}`);
    }
  };
  child.stdout.on("data", take);
  child.stderr.on("data", take);
  const exited = new Promise((done) => {
    child.on("exit", (code, signal) => {
      children.delete(child);
      log(`[daemon] THE PROCESS ENDED code=${code} signal=${signal}`);
      listening.reject(new Error("The daemon ended before it listened."));
      done();
    });
  });
  const origin = await listening.promise;
  return {
    origin,
    pid: child.pid,
    /** The HTTP lines of the daemon, with no `/control` line. */
    http,
    async kill(signal = "SIGKILL") {
      log(`[driver] ${signal} to the daemon (pid ${child.pid})`);
      child.kill(signal);
      await exited;
    },
  };
}

/** The daemon of this run: the one of `ORIGIN`, or a new one. */
export async function openDaemon() {
  if (process.env.ORIGIN) {
    log(`[driver] ORIGIN is set: the driver uses the daemon at ${process.env.ORIGIN} and starts none`);
    return { origin: process.env.ORIGIN, owned: undefined, control: control(process.env.ORIGIN) };
  }
  const owned = await startDaemon();
  return { origin: owned.origin, owned, control: control(owned.origin) };
}

/** A count of the HTTP lines of the daemon, as `POST /mcp -> 200: 7`. */
export const countHttp = (lines) => {
  const counts = {};
  for (const { method, url, status } of lines) {
    const key = `${method} ${url} -> ${status}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
};

/** A record of the Tool host, with the fields that prove a claim. */
export const recordLine = ({
  thread,
  process: owner,
  tool,
  input,
  meta,
  callId,
  handling,
  ok,
  millis,
  protocolVersion,
  client,
}) => ({
  thread,
  process: owner,
  tool,
  input,
  handling,
  ok,
  millis,
  callId,
  meta,
  protocolVersion,
  client,
});
