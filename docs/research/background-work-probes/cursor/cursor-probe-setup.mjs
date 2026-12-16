// PROTOTYPE, not for a pull request. What each case of `real-cursor.mjs`
// uses: the TanStack AI packages, the probe adapter, the SDK of the child,
// the folders of the run, the log, the credential, the facts and the checks.
import { existsSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { factLog } from "../shared/background-work.mjs";
import { makeCursorChildProbe } from "./cursor-child-adapter.mjs";
import { readCredential } from "./cursor-credential.mjs";

const which = process.argv[2];
const here = dirname(fileURLToPath(import.meta.url));
const repository = resolve(here, "../../../..");

// --- The TanStack AI packages ---
const roots = (
  process.env.PACKAGES_FROM ??
  `${join(repository, "packages/claude-code")}:${join(repository, "packages/cursor-acp")}`
)
  .split(":")
  .filter(Boolean);
function packageDir(name) {
  for (const root of roots) {
    const dir = join(root, "node_modules/@tanstack", name);
    if (existsSync(dir)) return realpathSync(dir);
  }
  throw new Error(`No @tanstack/${name} below PACKAGES_FROM.`);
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
const { getLiveTurn } = await load("ai", "./adapter-internals");
// The published `@tanstack/ai` has no `getLiveTurn`. Then a turn has no steer
// and no request of the adapter (no question).
const hasLiveTurn = getLiveTurn !== undefined;
const { SandboxCapability, getSandbox, defineSandbox, withSandbox, nodeHttpBridgeProvisioner } =
  await load("ai-sandbox");
const { createHarnessHost, defineHarness, definePlugin } = await load("ai-harness");
const { memoryPersistence } = await load("ai-persistence");
const { localProcessSandbox } = await load("ai-sandbox-local-process");

const cursorChildProbe = makeCursorChildProbe({
  EventType,
  BaseTextAdapter,
  SandboxCapability,
  getSandbox,
  getLiveTurn,
  nodeHttpBridgeProvisioner,
});

// --- The SDK of the child ---
const sdkRoot = process.env.SDK_FROM ?? here;
const sdkEntry = pathToFileURL(join(sdkRoot, "node_modules/@cursor/sdk/dist/esm/index.js")).href;
const sdkVersion = JSON.parse(
  readFileSync(join(sdkRoot, "node_modules/@cursor/sdk/package.json"), "utf8"),
).version;

// --- The run ---
const work = realpathSync(mkdtempSync(join(tmpdir(), "bg-cursor-")));
const state = realpathSync(mkdtempSync(join(tmpdir(), "bg-cursor-state-")));
const probeLog = join(state, "probe.log");
const wireLog = join(state, "wire.log");
const t0 = Date.now();
const log = (...parts) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s]`, ...parts);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const short = (value, max = 700) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max)}...(${text.length} chars)` : text;
};
const probe = () =>
  existsSync(probeLog)
    ? readFileSync(probeLog, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line))
    : [];
const events = (name) => probe().filter((entry) => entry.event === name);
const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
/** Wait until `test()` gives a value that is not `undefined` or `false`. */
async function until(what, test, timeoutMs = 60_000, stepMs = 100) {
  const startedAt = Date.now();
  for (;;) {
    const value = await test();
    if (value !== undefined && value !== false) return value;
    if (Date.now() - startedAt > timeoutMs) throw new Error(`Timeout (${timeoutMs} ms): ${what}`);
    await sleep(stepMs);
  }
}

const unhandled = [];
process.on("unhandledRejection", (reason) => {
  unhandled.push(`${reason?.name}: ${reason?.message}`);
  log("UNHANDLED REJECTION", `${reason?.name}: ${reason?.message}`);
});

// The credential: the driver reads it, as the Credential store of Cogwork
// does. It goes to the adapter as a value. It is never printed.
const credential = await readCredential();
if (!credential) {
  console.error("NOT RUN: the probe has no Cursor credential. Run `node cursor-credential.mjs sign-in`.");
  process.exit(2);
}

// --- The facts, and the checks ---
const facts = factLog(log);
const failures = [];
function check(what, pass, detail) {
  log(
    `${pass ? "ASSERT ok    " : "ASSERT FAILED"} ${what}${detail === undefined ? "" : ` :: ${short(detail, 400)}`}`,
  );
  if (!pass) failures.push(what);
  return pass;
}
/** The expected activity at one step of a case. */
const expectActivity = (step, expected) =>
  check(`activity is ${expected}: ${step}`, facts.state().activity === expected, {
    activity: facts.state().activity,
    turn: facts.state().turn,
    background: facts.state().background.map(({ id, kind, mark, holds }) => ({ id, kind, mark, holds })),
  });

export {
  which,
  here,
  roots,
  versions,
  EventType,
  toolDefinition,
  getLiveTurn,
  hasLiveTurn,
  defineSandbox,
  withSandbox,
  createHarnessHost,
  defineHarness,
  definePlugin,
  memoryPersistence,
  localProcessSandbox,
  cursorChildProbe,
  sdkEntry,
  sdkVersion,
  work,
  state,
  probeLog,
  wireLog,
  t0,
  log,
  sleep,
  short,
  probe,
  events,
  isAlive,
  until,
  unhandled,
  credential,
  facts,
  failures,
  check,
  expectActivity,
};
