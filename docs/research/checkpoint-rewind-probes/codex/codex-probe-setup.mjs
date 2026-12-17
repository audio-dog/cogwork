// PROTOTYPE, not for a pull request. What each case driver uses: the
// TanStack AI packages, the probe adapter, the folders of the run, a new Git
// repository, one `@tanstack/ai-harness` session, the log, and the assertions.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { makeCodexProbe } from "./codex-probe-adapter.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../../../..");

// --- The TanStack AI packages: of `PACKAGES_FROM` ---
const roots = (
  process.env.PACKAGES_FROM ??
  ["claude-code", "codex-cli", "cursor-acp", "engine"]
    .map((name) => `${repositoryRoot}/packages/${name}`)
    .join(":")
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
const { getLiveTurn } = await load("ai", "./adapter-internals");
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
const { createHarnessHost, defineHarness } = await load("ai-harness");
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
// The smallest model of the catalog of this machine that passed each case.
const MODEL = process.env.MODEL ?? "gpt-6-luna";
const EFFORT = process.env.EFFORT ?? "low";
const t0 = Date.now();
const at = (ms) => ((ms - t0) / 1000).toFixed(1);
const log = (...parts) => console.log(`[${at(Date.now())}s]`, ...parts);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const short = (value, max = 400) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max)}…(${text.length} chars)` : text;
};

/**
 * The model catalog of this machine (`model_catalog_json` of `~/.codex/config.toml`) gives no
 * model the `apply_patch` tool: no entry has `apply_patch_tool_type`. This writes a copy of the
 * catalog below the folder of the run, in which `MODEL` has `apply_patch_tool_type: "freeform"`,
 * and returns the `config` of `thread/start` that selects the copy. The file of the person does
 * not change.
 */
function editToolConfig(dir) {
  const config = readFileSync(join(homedir(), ".codex/config.toml"), "utf8");
  const source = /^model_catalog_json\s*=\s*"([^"]+)"/m.exec(config)?.[1];
  if (!source)
    return { threadConfig: {}, note: "the config has no model_catalog_json: the built-in catalog applies" };
  const catalog = JSON.parse(readFileSync(source, "utf8"));
  const entry = catalog.models.find((model) => model.slug === MODEL);
  const had = entry?.apply_patch_tool_type ?? null;
  if (entry) entry.apply_patch_tool_type = "freeform";
  const copy = join(dir, "model-catalog-with-apply-patch.json");
  writeFileSync(copy, JSON.stringify(catalog));
  return {
    threadConfig: { model_catalog_json: copy },
    note: `catalog ${source}: ${catalog.models.filter((model) => model.apply_patch_tool_type && model !== entry).length} other models have apply_patch_tool_type; ${MODEL} had ${JSON.stringify(had)}; the copy ${copy} gives it "freeform"`,
  };
}

/** A new folder of one run, below `/tmp/wf1741/codex/`. */
function runFolder(name) {
  const base = "/tmp/wf1741/codex";
  mkdirSync(base, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "");
  const dir = join(realpathSync(base), `${name}-${stamp}-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

const git = (repository, ...args) =>
  execFileSync("git", args, { cwd: repository, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** A new Git repository with one commit of small text files. */
function makeRepository(dir, files) {
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "--quiet", "--initial-branch=main");
  git(dir, "config", "user.name", "Probe");
  git(dir, "config", "user.email", "probe@cogwork.invalid");
  git(dir, "config", "commit.gpgsign", "false");
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  git(dir, "add", "-A");
  git(dir, "commit", "--quiet", "-m", "start");
  return dir;
}

/** `git status`, `HEAD`, the branch and the files of the folder, as one value. */
const gitState = (repository) => ({
  status: git(repository, "status", "--porcelain=v1", "--untracked-files=all"),
  head: git(repository, "rev-parse", "HEAD"),
  branch: git(repository, "rev-parse", "--abbrev-ref", "HEAD"),
  files: readdirSync(repository)
    .filter((name) => name !== ".git")
    .sort()
    .map((name) => `${name}:${readFileSync(join(repository, name), "utf8").length}`)
    .join(" "),
});

// --- The assertions ---
const assertions = [];
function expect(step, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  assertions.push({ step, ok });
  log(
    `ASSERT ${ok ? "ok" : "FAILED"}: ${step}: ${short(actual, 300)}${ok ? "" : ` (expected ${short(expected, 300)})`}`,
  );
  return ok;
}
function summary() {
  const failed = assertions.filter((assertion) => !assertion.ok);
  log(
    `RESULT ${failed.length === 0 ? "passed" : "FAILED"}: ${assertions.length - failed.length} of ${assertions.length} assertions ok${failed.length ? `; failed: ${failed.map((entry) => entry.step).join(" | ")}` : ""}`,
  );
  if (failed.length > 0) process.exitCode = 1;
}

function header(
  title,
  extra = "",
  permissions = "approvalPolicy never, sandbox danger-full-access (Full access)",
) {
  log(`case ${title}; ${cliVersion}; model ${MODEL} (${EFFORT}); ${permissions}${extra}`);
  log(`PACKAGES ${JSON.stringify(versions)}; live turn ${getLiveTurn ? "present" : "absent"}`);
}

/** The rollout files of today that have the id of the Codex thread in the first line. */
function rolloutFilesOf(codexThreadId) {
  const now = new Date();
  const found = [];
  for (const base of [join(homedir(), ".codex/sessions"), join(homedir(), ".codex/archived_sessions")]) {
    const day = join(
      base,
      String(now.getFullYear()),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    );
    if (!existsSync(day)) continue;
    for (const name of readdirSync(day)) {
      if (!name.startsWith("rollout-")) continue;
      const path = join(day, name);
      const text = readFileSync(path, "utf8");
      const first = text.slice(0, text.indexOf("\n"));
      if (first.includes(codexThreadId)) found.push(path);
    }
  }
  return found.sort();
}

/** The rollout file that the state database of Codex names for the thread now (a read only). */
function currentRolloutOf(codexThreadId) {
  try {
    return execFileSync(
      "sqlite3",
      [
        "-readonly",
        join(homedir(), ".codex/state_5.sqlite"),
        `select rollout_path from threads where id = '${codexThreadId.replace(/[^0-9a-f-]/g, "")}'`,
      ],
      { encoding: "utf8" },
    )
      .trim()
      .replace(homedir(), "~");
  } catch (error) {
    return `(no read: ${String(error).slice(0, 120)})`;
  }
}

/** What one rollout file holds: its first line, the turns that started in it, and the user messages. */
function rolloutSummary(path) {
  const lines = readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return { type: "not-json" };
      }
    });
  const userMessages = [];
  const turnIds = new Set();
  for (const line of lines) {
    if (line.type !== "event_msg") continue;
    if (line.payload?.type === "task_started") turnIds.add(line.payload.turn_attribution?.turn_id);
    if (line.payload?.type === "item_completed" && line.payload.item?.type === "UserMessage") {
      userMessages.push(
        (line.payload.item.content ?? [])
          .map((part) => part.text ?? "")
          .join("")
          .slice(0, 60),
      );
    }
  }
  const meta = lines[0]?.payload ?? {};
  return {
    file: path.replace(homedir(), "~"),
    bytes: readFileSync(path).length,
    lines: lines.length,
    // `id` is the id of the Codex thread. `history_base` points at a prefix of an older file.
    meta: {
      id: meta.id,
      history_mode: meta.history_mode,
      history_base: meta.history_base ?? null,
      cwd: meta.cwd,
    },
    turnsStarted: turnIds.size,
    userMessages,
  };
}

/**
 * One `@tanstack/ai-harness` session on the probe adapter. `root`: the
 * sandbox folder (the working folder of the thread is `cwd`, in it).
 */
async function openSession({ threadId, root, cwd, tools, config = {} }) {
  const streamItems = [];
  const turns = [];
  const adapter = codexProbe({
    command: `${realCodex} app-server`,
    sandboxRoot: root,
    cwd,
    approvalPolicy: "never",
    sandbox: "danger-full-access",
    // Codex can ask for an MCP tool also in this mode. The adapter accepts.
    acceptElicitations: true,
    ephemeral: false,
    model: MODEL,
    effort: EFFORT,
    onProcess: (entry) => log("PROCESS started", JSON.stringify(entry)),
    onTurn: (turn) => {
      turns.push(turn);
      log("TURN started in Codex", short(turn, 900));
    },
    onItem: (method, item) => {
      streamItems.push({ method, type: item.type, id: item.id });
      if (method !== "item/completed") return;
      const detail =
        item.type === "commandExecution"
          ? {
              command: item.command,
              cwd: item.cwd,
              exitCode: item.exitCode,
              output: short(item.aggregatedOutput ?? "", 200),
            }
          : item.type === "fileChange"
            ? {
                status: item.status,
                changes: item.changes?.map((change) => ({ path: change.path, kind: change.kind })),
              }
            : item.type === "mcpToolCall"
              ? {
                  server: item.server,
                  tool: item.tool,
                  status: item.status,
                  result: short(item.result ?? item.error ?? null, 200),
                }
              : item.type === "agentMessage"
                ? { text: short(item.text ?? "", 300) }
                : {};
      log(`ITEM ${item.type}`, short(detail, 700));
    },
    onElicitation: (params) => log("ELICITATION (the adapter accepts it)", short(params, 300)),
    onIdleRequest: (message) => {
      log("SERVER REQUEST WITH NO TURN", short({ method: message.method, params: message.params }, 400));
      return undefined;
    },
    ...config,
  });
  const persistence = memoryPersistence();
  const host = createHarnessHost({ persistence });
  const session = await host.open(
    defineHarness({
      name: "prototype/checkpoint-rewind-codex",
      adapter,
      ...(tools ? { tools } : {}),
      middleware: [
        withSandbox(
          defineSandbox({
            id: `checkpoint-rewind-codex-${threadId}`,
            // On macOS, the CLI finds its sign-in by `USER` and `CODEX_HOME`.
            provider: localProcessSandbox({ dir: root, passEnv: ["USER", "CODEX_HOME"] }),
          }),
        ),
      ],
    }),
    { threadId },
  );
  session.onEvent("RUN_STARTED", ({ event }) => log("event RUN_STARTED", event.runId));
  session.onEvent("RUN_FINISHED", ({ event }) => log("event RUN_FINISHED", event.runId));
  session.onEvent("RUN_ERROR", ({ event }) => log("event RUN_ERROR", short(event, 300)));
  session.onEvent("TOOL_CALL_START", ({ event }) => log("event TOOL_CALL_START", event.toolCallName));
  /** One turn of the session. Returns the text of the agent. */
  const send = async (text) => {
    log(`PERSON: ${short(text, 300)}`);
    const from = streamItems.length;
    const result = await session.send(text).then(
      (value) => value,
      (error) => ({ text: `(the turn rejected: ${error})`, rejected: true }),
    );
    log(`AGENT: ${short(result.text ?? "", 400)}`);
    return { text: result.text ?? "", rejected: result.rejected === true, items: streamItems.slice(from) };
  };
  const close = async () => {
    await adapter.closeAll();
    await Promise.race([host.close(), sleep(10_000)]);
  };
  return { session, adapter, host, persistence, send, close, streamItems, turns };
}

/** The item types of a part of the stream, with the count of `item/completed`. */
const itemTypes = (items) => {
  const counts = {};
  for (const item of items)
    if (item.method === "item/completed") counts[item.type] = (counts[item.type] ?? 0) + 1;
  return counts;
};

export {
  here,
  repositoryRoot,
  versions,
  toolDefinition,
  realCodex,
  cliVersion,
  MODEL,
  EFFORT,
  log,
  sleep,
  short,
  runFolder,
  editToolConfig,
  git,
  makeRepository,
  gitState,
  assertions,
  expect,
  summary,
  header,
  rolloutFilesOf,
  rolloutSummary,
  currentRolloutOf,
  openSession,
  itemTypes,
};
