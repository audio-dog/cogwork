// PROTOTYPE, not for a pull request. What each case of `real-claude.mjs`
// uses: the TanStack AI packages, the probe adapter, the folders of the run,
// the log, and the checks.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { query } from "@anthropic-ai/claude-agent-sdk";

import { makeClaudeBackgroundProbe } from "./claude-background-probe-adapter.mjs";

const which = process.argv[2];
const here = dirname(fileURLToPath(import.meta.url));
const repository = resolve(here, "../../../..");

// --- The TanStack AI packages ---
const packagesFrom = (
  process.env.PACKAGES_FROM ??
  ["claude-code", "codex-cli", "engine"].map((name) => join(repository, "packages", name)).join(":")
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
const { getLiveTurn } = await load("ai", "./adapter-internals");
const { SandboxCapability, getSandbox, defineSandbox, withSandbox, nodeHttpBridgeProvisioner } =
  await load("ai-sandbox");
const { translateSdkStream } = await load("ai-claude-code");
const { createHarnessHost, defineHarness, definePlugin } = await load("ai-harness");
const { memoryPersistence } = await load("ai-persistence");
const { localProcessSandbox } = await load("ai-sandbox-local-process");

const claudeProbe = makeClaudeBackgroundProbe({
  query,
  EventType,
  BaseTextAdapter,
  getLiveTurn,
  translateSdkStream,
  getSandbox,
  SandboxCapability,
  nodeHttpBridgeProvisioner,
});

// --- The run ---
const realClaude = process.env.CLAUDE ?? execFileSync("which", ["claude"], { encoding: "utf8" }).trim();
const cliVersion = execFileSync(realClaude, ["--version"], {
  encoding: "utf8",
}).trim();
const sdkVersion = JSON.parse(
  readFileSync(join(here, "node_modules/@anthropic-ai/claude-agent-sdk/package.json"), "utf8"),
).version;
const work = realpathSync(mkdtempSync(join(tmpdir(), "bg-claude-")));
const logs = realpathSync(mkdtempSync(join(tmpdir(), "bg-claude-logs-")));
const wireLog = join(logs, "wire.log");
const t0 = Date.now();
const at = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(5);
const log = (...parts) => console.log(`[${at()}s]`, ...parts);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const short = (value, max = 300) => {
  const text = typeof value === "string" ? value : (JSON.stringify(value) ?? "undefined");
  return text.length > max ? `${text.slice(0, max)}…` : text;
};
const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
/** The OS processes whose command line has `text`. */
const processesWith = (text) => {
  try {
    // `pgrep` reads the text as a regular expression.
    const pattern = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return execFileSync("pgrep", ["-fl", pattern], { encoding: "utf8" })
      .trim()
      .split("\n")
      .filter((line) => line !== "" && !line.includes("pgrep"))
      .map((line) => line.slice(0, 60));
  } catch {
    return [];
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

const host = createHarnessHost({ persistence: memoryPersistence() });

export {
  which,
  here,
  versions,
  getLiveTurn,
  toolDefinition,
  defineHarness,
  definePlugin,
  withSandbox,
  defineSandbox,
  localProcessSandbox,
  claudeProbe,
  realClaude,
  cliVersion,
  sdkVersion,
  work,
  wireLog,
  log,
  sleep,
  short,
  isAlive,
  processesWith,
  checks,
  check,
  until,
  host,
};
