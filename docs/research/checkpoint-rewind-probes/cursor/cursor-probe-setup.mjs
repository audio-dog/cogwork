// PROTOTYPE, not for a pull request. What each case of `real-cursor.mjs`
// uses: the TanStack AI packages, the probe adapter, the SDK of the child,
// the folders of the run, the log, the credential, the checks, and the
// function that opens one Session.
//
// A **Session** here is: one SDK agent (the native conversation), one child
// process, one adapter object, and one `@tanstack/ai-harness` session.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { makeCursorChildProbe } from "./cursor-child-adapter.mjs";
import { readCredential } from "./cursor-credential.mjs";

const which = process.argv[2];
const here = dirname(fileURLToPath(import.meta.url));
const repositoryOfCogwork = resolve(here, "../../../..");
const model = process.env.CURSOR_MODEL ?? "composer-2.5";
/** The name of the log file: `out/<LOG_NAME>.log`. */
const logName = process.env.LOG_NAME ?? which;

// --- The TanStack AI packages (the packages of this repository, with the Cogwork patch) ---
const roots = (
  process.env.PACKAGES_FROM ??
  `${join(repositoryOfCogwork, "packages/claude-code")}:${join(repositoryOfCogwork, "packages/cursor-acp")}`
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
const { EventType } = await load("ai");
const { BaseTextAdapter } = await load("ai", "./adapters");
const { SandboxCapability, getSandbox, defineSandbox, withSandbox } = await load("ai-sandbox");
const { createHarnessHost, defineHarness } = await load("ai-harness");
const { memoryPersistence } = await load("ai-persistence");
const { localProcessSandbox } = await load("ai-sandbox-local-process");

const cursorChildProbe = makeCursorChildProbe({ EventType, BaseTextAdapter, SandboxCapability, getSandbox });

// --- The SDK of the child: the published package of this folder, with no patch ---
const sdkEntry = pathToFileURL(join(here, "node_modules/@cursor/sdk/dist/esm/index.js")).href;
const sdkVersion = JSON.parse(
  readFileSync(join(here, "node_modules/@cursor/sdk/package.json"), "utf8"),
).version;

// --- The log: the console, and `out/<name>.log` ---
const outDir = join(here, "out");
mkdirSync(outDir, { recursive: true });
const logFile = join(outDir, `${logName}.log`);
writeFileSync(logFile, "");
const t0 = Date.now();
/** The texts that no line of the log can hold: the API key, and the OS name of the person. */
const secrets = [[userInfo().username, "(user)"]];
function log(...parts) {
  let line = `[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s] ${parts.join(" ")}`;
  for (const [secret, label] of secrets) line = line.split(secret).join(label);
  console.log(line);
  writeFileSync(logFile, `${line}\n`, { flag: "a" });
}
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const short = (value, max = 700) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (text === undefined) return "undefined";
  return text.length > max ? `${text.slice(0, max)}...(${text.length} chars)` : text;
};

const unhandled = [];
process.on("unhandledRejection", (reason) => {
  unhandled.push(`${reason?.name}: ${reason?.message}`);
  log("UNHANDLED REJECTION", `${reason?.name}: ${reason?.message}`);
});

// --- The credential: the driver reads it. It goes to the adapter as a value. It is never printed. ---
const credential = await readCredential();
if (!credential) {
  log("NOT RUN: the probe has no Cursor credential.");
  process.exit(2);
}
secrets.push([credential.apiKey, "(api key)"]);
/** Remove the API key from a text, if an error message of the SDK holds it. */
const scrub = (text) => String(text).split(credential.apiKey).join("(api key)");

// --- The checks ---
const failures = [];
function check(what, pass, detail) {
  log(
    `${pass ? "ASSERT ok    " : "ASSERT FAILED"} ${what}${detail === undefined ? "" : ` :: ${short(detail, 500)}`}`,
  );
  if (!pass) failures.push(what);
  return pass;
}
/** A fact that is not a pass or a failure. */
const observe = (what, detail) =>
  log(`OBSERVED      ${what}${detail === undefined ? "" : ` :: ${short(detail, 900)}`}`);

// --- The folders of one run: a new Git repository, and a state folder beside it ---
const git = (repository, ...args) =>
  execFileSync(
    "git",
    [
      "-c",
      "user.name=Probe",
      "-c",
      "user.email=probe@cogwork.invalid",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    {
      cwd: repository,
      encoding: "utf8",
      // No global and no system configuration: the test repository gets no data of the person.
      env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" },
    },
  );

/**
 * A new Git repository with one commit, below `/tmp/wf1741/cursor/`. `state` holds the store of
 * the SDK, the test home of the child, and the logs of the adapter. It is NOT in the repository,
 * so a checkpoint does not hold it.
 */
function newRunFolders(files) {
  const base = "/tmp/wf1741/cursor";
  mkdirSync(base, { recursive: true });
  const root = realpathSync(mkdtempSync(join(base, `case-${which}-`)));
  const repository = join(root, "repo");
  const state = join(root, "state");
  mkdirSync(repository);
  mkdirSync(join(state, "home"), { recursive: true });
  mkdirSync(join(state, "sdk-store"), { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(repository, name), content);
  git(repository, "init", "--quiet", "--initial-branch=main");
  git(repository, "add", "-A");
  git(repository, "commit", "--quiet", "-m", "first commit");
  return { root, repository, state };
}

// --- One Session ---
const persistence = memoryPersistence();
const host = createHarnessHost({ persistence });
const openSessions = [];
const command = `"${process.execPath}" "${join(here, "cursor-sdk-child.mjs")}"`;

/**
 * Open one Session: a new adapter object and one `@tanstack/ai-harness` session.
 * - With no `agentId`, the first turn makes a new SDK agent (`Agent.create`).
 * - With `agentId`, the first turn resumes that SDK agent (`Agent.resume`).
 */
async function openSession({ label, threadId, repository, state, agentId }) {
  const notes = [];
  const adapter = cursorChildProbe({
    command,
    apiKey: credential.apiKey,
    model,
    sdk: sdkEntry,
    name: `checkpoint-rewind probe ${label}`,
    storeDir: join(state, "sdk-store"),
    // The child gets a test home: the SDK writes `~/.cursor/projects/...` there.
    ...(process.env.PROBE_REAL_HOME === "1" ? {} : { env: { HOME: join(state, "home") } }),
    probeLog: join(state, "probe.log"),
    wireLog: join(state, "wire.log"),
    ...(agentId ? { agentId } : {}),
    onNote: (entry) => notes.push(entry),
  });
  const session = await host.open(
    defineHarness({
      name: "prototype/checkpoint-rewind-cursor",
      adapter,
      middleware: [
        withSandbox(
          defineSandbox({
            id: `checkpoint-rewind-cursor-${label}`,
            provider: localProcessSandbox({ dir: repository, passEnv: ["USER"] }),
          }),
        ),
      ],
    }),
    { threadId },
  );
  /** The events of the session stream, as they came. */
  const stream = [];
  session.onEvent(({ event }) => {
    if (event.type === "TOOL_CALL_START") stream.push({ type: event.type, name: event.toolCallName });
    else if (event.type === "TOOL_CALL_RESULT")
      stream.push({ type: event.type, content: short(event.content, 300) });
    else if (event.type === "RUN_ERROR") stream.push({ type: event.type, message: scrub(event.message) });
    else if (event.type === "RUN_STARTED" || event.type === "RUN_FINISHED")
      stream.push({ type: event.type, ...(event.usage ? { usage: event.usage } : {}) });
  });

  const record = {
    label,
    threadId,
    session,
    adapter,
    /** The turns of this Session, as the driver saw them. */
    turns: [],
    get agentId() {
      return adapter.agentId;
    },
    /** Send one message of the person and wait for the end of its turn. */
    async turn(turnLabel, prompt, { showPrompt = 600 } = {}) {
      log(`SEND ${label} ${turnLabel} (${prompt.length} chars):`, short(prompt, showPrompt));
      const noteStart = notes.length;
      const streamStart = stream.length;
      const startedAt = Date.now();
      const result = await session.send(prompt).then(
        (value) => ({ text: value.text }),
        (error) => ({ rejected: scrub(String(error)) }),
      );
      const turnNotes = notes.slice(noteStart);
      const end = turnNotes.find((entry) => entry.event === "run.end");
      const tools = turnNotes
        .filter((entry) => entry.event === "tool.end")
        .map((entry) => ({ name: entry.name, args: entry.args, result: entry.result }));
      const turn = {
        label: turnLabel,
        prompt,
        text: result.text ?? end?.resultText ?? "",
        rejected: result.rejected,
        status: end?.status,
        error: end?.error,
        /** The usage of the run, as the SDK reports it (`RunResult.usage`). */
        usage: end?.usage,
        sdkRunId: end?.sdkRunId,
        ms: Date.now() - startedAt,
        tools,
        /** The tool calls that the stream of the session showed. */
        streamTools: stream
          .slice(streamStart)
          .filter((entry) => entry.type === "TOOL_CALL_START")
          .map((entry) => entry.name),
        otherUpdates: turnNotes.filter((entry) => entry.event === "update.other").map((entry) => entry.type),
        /** How the child made the SDK agent, when this turn started the child. */
        opened: turnNotes.find((entry) => entry.event === "child.open")?.how,
      };
      /** The input tokens of each model call of the run (`model-call-completed` updates of the SDK). */
      turn.modelCallInputTokens = turnNotes
        .filter((entry) => entry.event === "update.other" && entry.type === "model-call-completed")
        .map((entry) => entry.usage?.inputTokens);
      turn.modelCalls = turn.modelCallInputTokens.length;
      record.turns.push(turn);
      for (const entry of turnNotes) {
        if (entry.event === "child.open")
          log(
            `  child.open ${label}: ${entry.how}, agent ${entry.agentId}, pid ${entry.facts.pid}, @cursor/sdk ${entry.facts.sdkVersion}, node ${entry.facts.node}, apiKeyIsInEnv ${entry.facts.apiKeyIsInEnv}, apiKeyIsInArgv ${entry.facts.apiKeyIsInArgv}`,
          );
      }
      for (const tool of tools)
        log(`  TOOL ${tool.name} args ${short(tool.args, 300)} -> result ${short(tool.result, 400)}`);
      log(`  STREAM tool calls: ${JSON.stringify(turn.streamTools)}`);
      const others = {};
      for (const type of turn.otherUpdates) others[type] = (others[type] ?? 0) + 1;
      log(`  other SDK update types (count): ${JSON.stringify(others)}`);
      log(
        `  TURN ENDED ${label} ${turnLabel}: status ${turn.status}, ${turn.ms} ms, usage ${JSON.stringify(turn.usage)}, input tokens of each model call ${JSON.stringify(turn.modelCallInputTokens)}${turn.rejected ? `, REJECTED ${turn.rejected}` : ""}`,
      );
      log(`  REPLY: ${short(turn.text, 1500)}`);
      return turn;
    },
    /** The billed usage that the service reports for the SDK agent of this Session. */
    billedUsage: () => adapter.connection?.call("usage"),
    /** The end of the Session: the child calls `agent.close()` and ends. */
    async close() {
      await adapter.closeAll();
      log(`CLOSED ${label}: the child of agent ${adapter.agentId} ended`);
    },
  };
  openSessions.push(record);
  return record;
}

/** The end of a run: stop each child, and write the result line. */
async function finish(extra) {
  for (const record of openSessions) await record.adapter.closeAll().catch(() => undefined);
  await host.close().catch((error) => log("host.close failed", String(error)));
  log(
    "REPORT",
    JSON.stringify(
      {
        case: which,
        result: failures.length === 0 ? "passed" : "failed",
        failedChecks: failures,
        sdk: `@cursor/sdk ${sdkVersion} (published, no patch)`,
        model,
        packages: versions,
        credentialMethod: credential.method,
        sessions: openSessions.map((record) => ({
          label: record.label,
          threadId: record.threadId,
          agentId: record.agentId,
          turns: record.turns.length,
        })),
        unhandledRejections: unhandled,
        ...extra,
      },
      null,
      1,
    ),
  );
  log(
    `RESULT ${which}: ${failures.length === 0 ? "passed" : "FAILED"}${failures.length ? ` (${failures.length} checks: ${failures.join(" | ")})` : ""}`,
  );
}

export {
  which,
  here,
  model,
  repositoryOfCogwork,
  roots,
  versions,
  sdkEntry,
  sdkVersion,
  credential,
  scrub,
  log,
  sleep,
  short,
  failures,
  check,
  observe,
  git,
  newRunFolders,
  openSession,
  finish,
};
