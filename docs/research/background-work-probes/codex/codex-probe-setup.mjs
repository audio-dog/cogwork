// PROTOTYPE, not for a pull request. What each case of `real-codex.mjs` uses:
// the TanStack AI packages, the probe adapter, the folders of the run, the
// log, the facts, and the assertions.

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { factLog } from "../shared/background-work.mjs";
import { makeCodexProbe } from "./codex-probe-adapter.mjs";

const which = process.argv[2];
const here = dirname(fileURLToPath(import.meta.url));
const repository = resolve(here, "../../../..");

// --- The TanStack AI packages: of `PACKAGES_FROM` ---
const roots = (
  process.env.PACKAGES_FROM ?? `${repository}/packages/claude-code:${repository}/packages/codex-cli`
)
  .split(":")
  .filter(Boolean);
function packageDir(name) {
  for (const root of roots) {
    const dir = join(root, "node_modules/@tanstack", name);
    if (existsSync(dir)) return realpathSync(dir);
  }
  throw new Error(`No @tanstack/${name} in PACKAGES_FROM.`);
}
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
// The published `@tanstack/ai` has no `getLiveTurn`: it is `undefined` here.
// Then no turn is live: the adapter takes no steer, and it gives no request
// of a turn to the session.
const { getLiveTurn } = await load("ai", "./adapter-internals");
const hasLiveTurn = getLiveTurn !== undefined;
const {
  SandboxCapability,
  getSandbox,
  defineSandbox,
  withSandbox,
  nodeHttpBridgeProvisioner,
  createBridgeEventChannel,
  mergeChunkStreams,
} = await load("ai-sandbox");
const { translateThreadEvents } = await load("ai-codex");
const { createHarnessHost, defineHarness, definePlugin, logIdOf } = await load("ai-harness");
const { memoryPersistence } = await load("ai-persistence");
const { localProcessSandbox } = await load("ai-sandbox-local-process");

const codexProbe = makeCodexProbe({
  EventType,
  BaseTextAdapter,
  SandboxCapability,
  getSandbox,
  getLiveTurn,
  translateThreadEvents,
  nodeHttpBridgeProvisioner,
  createBridgeEventChannel,
  mergeChunkStreams,
});

// --- The run ---
const realCodex = process.env.CODEX ?? execFileSync("which", ["codex"], { encoding: "utf8" }).trim();
const cliVersion = execFileSync(realCodex, ["--version"], { encoding: "utf8" }).trim();
const work = realpathSync(mkdtempSync(join(tmpdir(), "background-work-codex-")));
const logs = realpathSync(mkdtempSync(join(tmpdir(), "background-work-codex-logs-")));
const spawnLog = join(logs, "spawns.log");
const wireLog = join(logs, "wire.log");
const t0 = Date.now();
const at = (ms) => Number(((ms - t0) / 1000).toFixed(1));
const log = (...parts) => console.log(`[${at(Date.now())}s]`, ...parts);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const lines = (path) =>
  existsSync(path)
    ? readFileSync(path, "utf8")
        .trim()
        .split("\n")
        .filter((line) => line !== "")
        .map((line) => JSON.parse(line))
    : [];
const spawns = () => lines(spawnLog);
const short = (value, max = 400) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max)}…(${text.length} chars)` : text;
};
const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
/** The OS processes whose command line has `pattern`: `pid ppid pgid command`. */
const osProcesses = (pattern) => {
  try {
    return execFileSync("pgrep", ["-f", pattern], { encoding: "utf8" })
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((pid) =>
        execFileSync("ps", ["-o", "pid=,ppid=,pgid=,command=", "-p", pid], { encoding: "utf8" })
          .trim()
          .replace(/\s+/g, " "),
      )
      .filter(Boolean);
  } catch {
    return [];
  }
};

// The smallest model of the catalog of this machine that passed each case.
const MODEL = process.env.MODEL ?? "gpt-6-luna";
const EFFORT = process.env.EFFORT ?? "low";
const THREAD = `thread-${which}`;

/** The Codex values of each Permission mode (ADR 0052, the mapping of t3code). */
const MODES = {
  supervised: { approvalPolicy: "untrusted", approvalsReviewer: "user", sandbox: "read-only" },
  "auto-accept-edits": {
    approvalPolicy: "on-request",
    approvalsReviewer: "user",
    sandbox: "workspace-write",
  },
  auto: {
    approvalPolicy: "on-request",
    approvalsReviewer: "auto_review",
    sandbox: "workspace-write",
  },
  "full-access": {
    approvalPolicy: {
      granular: {
        mcp_elicitations: true,
        request_permissions: false,
        rules: false,
        sandbox_approval: false,
        skill_approval: false,
      },
    },
    approvalsReviewer: "user",
    sandbox: "danger-full-access",
    // Codex asks for an MCP tool also in this mode. The adapter accepts.
    acceptElicitations: true,
  },
};
const mode = process.env.MODE ?? "full-access";
/**
 * How Cogwork starts a wake turn. `note`: `note(text, { wake: true })` of a
 * session plugin. `send`: `session.send(text, { mode: 'followUp', inputId })`
 * with an input id that Cogwork makes (`wake-<n>`).
 */
const wakeVia = process.env.WAKE_VIA ?? "note";

// --- The facts, and the layer of Cogwork above the session ---
const facts = factLog(log);
/** One sequence for each fact: the facts of the adapter and of the session. */
let factChain = Promise.resolve();
const later = (work_) => {
  factChain = factChain.then(work_).catch((error) => log("FACT ERROR", String(error?.stack ?? error)));
  return factChain;
};
const settled = () => factChain;
const assertions = [];
/** Assert a value at one step of a case. */
function expect(step, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  assertions.push({ step, expected, actual, ok });
  log(
    `ASSERT ${ok ? "ok" : "FAILED"}: ${step}: ${JSON.stringify(actual)}${ok ? "" : ` (expected ${JSON.stringify(expected)})`}`,
  );
  return ok;
}
/** Assert the activity that the shared function computes from the facts. */
async function expectActivity(step, expected) {
  await settled();
  const state = facts.state();
  log(
    `STATE turn=${state.turn ?? "-"} requests=${state.requests.length} background=${JSON.stringify(
      state.background.map(({ id, kind, mark, holds }) => ({ id, kind, mark, holds })),
    )}`,
  );
  return expect(`activity ${step}`, state.activity, expected);
}
async function waitFor(label, test, ms) {
  const until = Date.now() + ms;
  for (;;) {
    await settled();
    const value = await test();
    if (value) return value;
    if (Date.now() > until) {
      log(`TIMEOUT after ${ms / 1000} s: ${label}`);
      return undefined;
    }
    await sleep(100);
  }
}

export {
  which,
  here,
  versions,
  roots,
  getLiveTurn,
  hasLiveTurn,
  toolDefinition,
  defineSandbox,
  withSandbox,
  createHarnessHost,
  defineHarness,
  definePlugin,
  logIdOf,
  memoryPersistence,
  localProcessSandbox,
  codexProbe,
  realCodex,
  cliVersion,
  work,
  logs,
  spawnLog,
  wireLog,
  at,
  log,
  sleep,
  lines,
  spawns,
  short,
  isAlive,
  osProcesses,
  MODEL,
  EFFORT,
  THREAD,
  MODES,
  mode,
  wakeVia,
  facts,
  later,
  settled,
  assertions,
  expect,
  expectActivity,
  waitFor,
};
