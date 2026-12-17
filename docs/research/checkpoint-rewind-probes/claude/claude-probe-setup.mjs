// PROTOTYPE, not for a pull request. What each case of `real-claude.mjs`
// uses: the TanStack AI packages, the probe adapter, the folders of the run,
// the log, the checks, and the reader of a Claude Code session file.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { query } from "@anthropic-ai/claude-agent-sdk";

import { makeClaudeProbe } from "./claude-probe-adapter.mjs";

const which = process.argv[2];
const here = dirname(fileURLToPath(import.meta.url));
const repository = resolve(here, "../../../..");

// --- The TanStack AI packages ---
const packagesFrom = (
  process.env.PACKAGES_FROM ??
  ["claude-code", "codex-cli", "cursor-acp", "engine"]
    .map((name) => join(repository, "packages", name))
    .join(":")
).split(":");
const packageDir = (name) => {
  for (const folder of packagesFrom) {
    const dir = join(folder, "node_modules/@tanstack", name);
    if (existsSync(dir)) return realpathSync(dir);
  }
  throw new Error(`@tanstack/${name} is not in PACKAGES_FROM`);
};
const versions = {};
async function load(name, subpath = ".") {
  const dir = packageDir(name);
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  versions[name] = manifest.version;
  const entry = manifest.exports[subpath];
  const file = typeof entry === "string" ? entry : entry.import;
  return import(pathToFileURL(join(dir, file)).href);
}
const { EventType, toolDefinition } = await load("ai");
const { BaseTextAdapter } = await load("ai", "./adapters");
const { SandboxCapability, getSandbox, defineSandbox, withSandbox, nodeHttpBridgeProvisioner } =
  await load("ai-sandbox");
const { translateSdkStream } = await load("ai-claude-code");
const { createHarnessHost, defineHarness } = await load("ai-harness");
const { memoryPersistence } = await load("ai-persistence");
const { localProcessSandbox } = await load("ai-sandbox-local-process");

const claudeProbe = makeClaudeProbe({
  query,
  EventType,
  BaseTextAdapter,
  translateSdkStream,
  getSandbox,
  SandboxCapability,
  nodeHttpBridgeProvisioner,
});

// --- The run ---
const realClaude = process.env.CLAUDE ?? execFileSync("which", ["claude"], { encoding: "utf8" }).trim();
const cliVersion = execFileSync(realClaude, ["--version"], { encoding: "utf8" }).trim();
const sdkVersion = JSON.parse(
  readFileSync(join(here, "node_modules/@anthropic-ai/claude-agent-sdk/package.json"), "utf8"),
).version;
const model = process.env.MODEL ?? "haiku";

/** The folder of this run: `/tmp/wf1741/claude/<case>-<time>`. */
const runRoot = process.env.RUN_ROOT ?? "/tmp/wf1741/claude";
mkdirSync(runRoot, { recursive: true });
const runFolder = join(
  realpathSync(runRoot),
  `${which}-${new Date()
    .toISOString()
    .replace(/[-:.TZ]/g, "")
    .slice(4, 14)}`,
);
mkdirSync(runFolder, { recursive: true });
const wireLog = join(runFolder, "wire.log");

const t0 = Date.now();
const at = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(5);
const log = (...parts) => console.log(`[${at()}s]`, ...parts);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const short = (value, max = 300) => {
  const text = typeof value === "string" ? value : (JSON.stringify(value) ?? "undefined");
  return text.length > max ? `${text.slice(0, max)}…` : text;
};
const id8 = (uuid) => (typeof uuid === "string" ? uuid.slice(0, 8) : String(uuid));
const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** What each case asserts. A failed check ends the case with exit code 1. */
const checks = [];
function check(name, isTrue, detail) {
  checks.push({ name, pass: Boolean(isTrue) });
  log(`CHECK ${isTrue ? "pass" : "FAIL"}: ${name}${detail === undefined ? "" : ` (${short(detail)})`}`);
}
async function until(what, isTrue, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isTrue()) return true;
    await sleep(100);
  }
  log(`TIMEOUT after ${timeoutMs / 1000} s: ${what}`);
  return false;
}

// --- Git ---
const gitIdentity = {
  GIT_AUTHOR_NAME: "Probe",
  GIT_AUTHOR_EMAIL: "probe@cogwork.invalid",
  GIT_COMMITTER_NAME: "Probe",
  GIT_COMMITTER_EMAIL: "probe@cogwork.invalid",
};
const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...gitIdentity } }).replace(
    /\n+$/,
    "",
  );

/** A new Git repository in the folder of the run, with one commit. */
function makeRepository(name, files) {
  const folder = join(runFolder, name);
  mkdirSync(folder, { recursive: true });
  git(folder, "init", "--quiet", "--initial-branch=main");
  for (const [file, text] of Object.entries(files)) writeFileSync(join(folder, file), text);
  git(folder, "add", "-A");
  git(folder, "commit", "--quiet", "-m", "first commit");
  return realpathSync(folder);
}

// --- The session file of Claude Code (the native conversation) ---
const claudeProjects = join(homedir(), ".claude", "projects");
/** The name of the folder that Claude Code makes from a working folder. */
const projectFolderOf = (cwd) => cwd.replace(/[^a-zA-Z0-9]/g, "-");
/** Each session file with this session id, in each project folder. */
function sessionFilesOf(sessionId) {
  return readdirSync(claudeProjects)
    .map((folder) => join(claudeProjects, folder, `${sessionId}.jsonl`))
    .filter((file) => existsSync(file));
}
const partText = (part) => {
  if (typeof part === "string") return part;
  if (part.type === "text") return part.text;
  if (part.type === "tool_use") return `tool_use ${part.name} ${short(part.input, 80)}`;
  if (part.type === "tool_result") {
    const content = typeof part.content === "string" ? part.content : JSON.stringify(part.content);
    return `tool_result${part.is_error ? " is_error" : ""} ${short(content, 110)}`;
  }
  return part.type;
};
/** The entries of a session file: one for each line. */
function readSessionFile(file) {
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line, index) => {
      const entry = JSON.parse(line);
      const content = entry.message?.content;
      const text =
        content === undefined
          ? (entry.subtype ?? entry.content ?? "")
          : typeof content === "string"
            ? content
            : content.map(partText).join(" | ");
      return {
        line: index + 1,
        type: entry.type,
        uuid: entry.uuid,
        parentUuid: entry.parentUuid,
        sessionId: entry.sessionId,
        cwd: entry.cwd,
        isSidechain: entry.isSidechain === true,
        text: short(String(text).replace(/\s+/g, " "), 130),
        raw: entry,
      };
    });
}
/** The chain entries (they have a uuid) from the root to `leafUuid`. */
function chainTo(entries, leafUuid) {
  const byUuid = new Map(entries.filter((entry) => entry.uuid).map((entry) => [entry.uuid, entry]));
  const chain = [];
  for (let entry = byUuid.get(leafUuid); entry; entry = byUuid.get(entry.parentUuid)) chain.unshift(entry);
  return chain;
}
/** The last `user` or `assistant` entry of the file: the leaf that a plain resume is likely to use. */
const lastMessageEntry = (entries) =>
  entries.findLast((entry) => (entry.type === "user" || entry.type === "assistant") && !entry.isSidechain);
/** Print the entries of a session file, with a mark for the chain of the last message. */
function printSessionFile(file, { onlyMessages = true } = {}) {
  const entries = readSessionFile(file);
  const leaf = lastMessageEntry(entries);
  const live = new Set(chainTo(entries, leaf?.uuid).map((entry) => entry.uuid));
  const types = {};
  for (const entry of entries) types[entry.type] = (types[entry.type] ?? 0) + 1;
  log(`SESSION FILE ${file}`);
  log(`  ${entries.length} lines, by type: ${JSON.stringify(types)}`);
  for (const entry of entries) {
    if (!entry.uuid) continue;
    if (onlyMessages && entry.type !== "user" && entry.type !== "assistant") continue;
    log(
      `  ${String(entry.line).padStart(3)} ${live.has(entry.uuid) ? "LIVE" : "dead"} ${entry.type.padEnd(9)} ${id8(entry.uuid)} <- ${id8(entry.parentUuid)} cwd=…/${String(entry.cwd).split("/").slice(-1)[0]} ${entry.text}`,
    );
  }
  return { entries, live };
}

/**
 * The API requests that the CLI recorded in a session file: for each
 * request, the messages that the model got. An `api-request` entry has the
 * hashes of the messages, and an `api-request-blob` entry has one message.
 */
function apiRequestsOf(file) {
  const entries = readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line));
  const blobs = new Map(
    entries.filter((entry) => entry.type === "api-request-blob").map((entry) => [entry.hash, entry.message]),
  );
  let previous = [];
  return entries
    .filter((entry) => entry.type === "api-request")
    .map((entry) => {
      previous = [...previous.slice(0, entry.keep ?? 0), ...(entry.tail ?? [])];
      // The file has no blob for a message that is equal to a chain entry.
      const messages = previous.map(
        (hash) =>
          blobs.get(hash) ?? {
            role: "(no blob)",
            content: `[${hash.slice(0, 6)}: the file holds this message only as a chain entry]`,
          },
      );
      return { timestamp: entry.timestamp, messages };
    });
}
/** One message of an API request in one line. It hides the instructions of the person. */
function describeRequestMessage(message) {
  const parts =
    typeof message.content === "string" ? [{ type: "text", text: message.content }] : message.content;
  const texts = parts.map((part) => {
    if (part.type === "text") {
      const text = part.text.replace(/\s+/g, " ");
      if (/user instructions are shown below|Contents of \//.test(text))
        return "[the instructions of the person]";
      const folder = /Primary working directory: (\S+)/.exec(text);
      if (folder) {
        return `[${/Environment update/.test(text) ? "environment update" : "environment"}: Primary working directory: ${folder[1]}]`;
      }
      return short(text, 170);
    }
    return short(partText(part), 230);
  });
  return `${message.role}: ${texts.join(" | ")}`;
}

/**
 * A copy of a session file with a new session id, in the same project
 * folder. Each variant of a case then starts from the same conversation. The
 * probe writes only copies of its own test sessions.
 */
function cloneSessionFile(file, sessionId) {
  const clone = randomUUID();
  const target = join(dirname(file), `${clone}.jsonl`);
  writeFileSync(target, readFileSync(file, "utf8").replaceAll(sessionId, clone));
  return { sessionId: clone, file: target };
}

const host = createHarnessHost({ persistence: memoryPersistence() });

export {
  which,
  here,
  versions,
  query,
  toolDefinition,
  defineHarness,
  withSandbox,
  defineSandbox,
  localProcessSandbox,
  claudeProbe,
  realClaude,
  cliVersion,
  sdkVersion,
  model,
  runFolder,
  wireLog,
  log,
  sleep,
  short,
  id8,
  isAlive,
  checks,
  check,
  until,
  git,
  makeRepository,
  claudeProjects,
  projectFolderOf,
  sessionFilesOf,
  readSessionFile,
  chainTo,
  lastMessageEntry,
  printSessionFile,
  cloneSessionFile,
  apiRequestsOf,
  describeRequestMessage,
  host,
};
