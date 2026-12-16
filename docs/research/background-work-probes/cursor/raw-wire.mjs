// PROTOTYPE, not for a pull request. A raw script with NO `@tanstack/ai-harness`
// session. It reads wire facts of `@cursor/sdk` first: what the SDK sends for
// a background shell (and a background Subagent), and what occurs to that
// work when the run ends. Label each result "ran, with no session".
//
//   node raw-wire.mjs shell|subagent|shell-next-run
//
// Environment: CURSOR_MODEL (default `default`), SLEEP (seconds, default 20).
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { readCredential } from "./cursor-credential.mjs";

// SDK_FROM: a folder with `node_modules/@cursor/sdk` (default: this folder).
const sdkRoot = process.env.SDK_FROM ?? import.meta.dirname;
const sdk = await import(pathToFileURL(join(sdkRoot, "node_modules/@cursor/sdk/dist/esm/index.js")).href);
const sdkVersion = JSON.parse(
  readFileSync(join(sdkRoot, "node_modules/@cursor/sdk/package.json"), "utf8"),
).version;
const which = process.argv[2] ?? "shell";
const seconds = Number(process.env.SLEEP ?? 20);
const t0 = Date.now();
const log = (...parts) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...parts);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const replacer = (_key, value) =>
  typeof value === "bigint"
    ? value.toString()
    : value instanceof Uint8Array
      ? `(${value.length} bytes)`
      : value;
const short = (value, max = 1600) => {
  const text = JSON.stringify(value, replacer);
  return text.length > max ? `${text.slice(0, max)}...(${text.length} chars)` : text;
};

const credential = await readCredential();
if (!credential) {
  console.error("NOT RUN: no Cursor credential.");
  process.exit(2);
}
const work = realpathSync(mkdtempSync(join(tmpdir(), "bg-cursor-raw-")));
const state = realpathSync(mkdtempSync(join(tmpdir(), "bg-cursor-raw-state-")));
log(
  `case ${which}, @cursor/sdk ${sdkVersion}, work folder ${work}, state folder ${state}, pid ${process.pid}`,
);

/** The processes below this process. */
function below() {
  const rows = execFileSync("ps", ["-axo", "pid=,ppid=,pgid=,command="], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\n")
    .flatMap((line) => {
      const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line);
      return match
        ? [
            {
              pid: Number(match[1]),
              parentPid: Number(match[2]),
              group: Number(match[3]),
              command: match[4].slice(0, 90),
            },
          ]
        : [];
    });
  const found = [];
  for (let parents = [process.pid]; parents.length > 0;) {
    const next = rows.filter((row) => parents.includes(row.parentPid) && !row.command.startsWith("ps "));
    found.push(...next);
    parents = next.map((row) => row.pid);
  }
  return found;
}
/** Each process of the machine that runs the marker command. */
const withMarker = (marker) =>
  execFileSync("ps", ["-axo", "pid=,ppid=,pgid=,command="], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split("\n")
    .filter((line) => line.includes(marker) && !line.includes("ps -axo"))
    .map((line) => line.trim().slice(0, 140));

const quiet = new Set(["text-delta", "thinking-delta", "token-delta", "partial-tool-call"]);
const seen = {};
const onDelta = ({ update }) => {
  seen[update.type] = (seen[update.type] ?? 0) + 1;
  if (quiet.has(update.type)) return;
  log("DELTA", short(update));
};

const agent = await sdk.Agent.create({
  apiKey: credential.apiKey,
  model: { id: process.env.CURSOR_MODEL ?? "default" },
  name: "background-work probe (raw)",
  local: {
    cwd: work,
    store: new sdk.JsonlLocalAgentStore(join(state, "sdk-store")),
    settingSources: [],
    sandboxOptions: { enabled: false },
    autoReview: false,
  },
});
log("agent", agent.agentId, "keys", Object.keys(agent).join(","));

async function turn(prompt, label) {
  log(`SEND ${label}:`, prompt);
  const run = await agent.send(prompt, { onDelta });
  run.onDidChangeStatus((status) => log(`RUN STATUS ${label}`, status));
  const result = await run.wait();
  log(
    `RUN END ${label}`,
    short({
      status: result.status,
      durationMs: result.durationMs,
      result: result.result,
      error: result.error?.message,
    }),
  );
  return { run, result };
}

/** The terminal files that the SDK wrote for the work folder (`~/.cursor/projects/<slug>/terminals/<shell id>.txt`). */
const terminalsDir = join(
  homedir(),
  ".cursor",
  "projects",
  work.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  "terminals",
);
function terminalFiles() {
  if (!existsSync(terminalsDir)) return [];
  return readdirSync(terminalsDir)
    .filter((name) => /^\d+\.txt$/.test(name))
    .map((name) => join(terminalsDir, name));
}

const marker = `sleep ${seconds}`;
let markerCount = 0;
setInterval(() => {
  const count = withMarker(marker).length;
  if (count !== markerCount) log(`OS: processes with the marker: ${markerCount} -> ${count}`);
  markerCount = count;
}, 250).unref();
const second =
  process.env.SECOND_COMMAND === "1"
    ? " Then run the shell command `sleep 6` in the FOREGROUND and wait for it."
    : "";
if (which === "shell" || which === "shell-next-run") {
  await turn(
    `Start the shell command \`sleep ${seconds}; echo done > bg-done.txt\` as a BACKGROUND command (do not wait for it to finish; send it to the background immediately).${second} ` +
      "Then reply with one line: the id of the background shell and its pid, as you know them. Then end your turn. Do NOT wait for the command.",
    "1",
  );
  log("AFTER RUN 1: processes below this process", short(below()));
  log("AFTER RUN 1: processes with the marker", short(withMarker(marker)));
  const files = terminalFiles();
  log("AFTER RUN 1: terminal files", short(files));
  for (const file of files) log("TERMINAL FILE", file, "\n" + readFileSync(file, "utf8").slice(0, 1200));
  if (which === "shell-next-run") {
    await sleep(3000);
    await turn("Reply with exactly one word: OK. Do not run a command.", "2");
    log("AFTER RUN 2: processes with the marker", short(withMarker(marker)));
  }
  // The command writes the file `seconds` after its start, if nothing stopped it.
  for (let waited = 0; waited < (seconds + 8) * 1000; waited += 2000) {
    await sleep(2000);
    const alive = withMarker(marker);
    const done = existsSync(join(work, "bg-done.txt"));
    log(`WATCH +${waited + 2000}ms: marker processes ${alive.length}, bg-done.txt ${done}`);
    if (done || alive.length === 0) break;
  }
  await sleep(1500);
  log("END: bg-done.txt exists", existsSync(join(work, "bg-done.txt")));
  for (const file of terminalFiles())
    log("TERMINAL FILE AT END", file, "\n" + readFileSync(file, "utf8").slice(0, 1200));
  await turn(
    "Did the background command finish? Answer from what you know now, with no tool call. Reply with one line.",
    "after",
  );
} else if (which === "subagent") {
  await turn(
    `Start ONE subagent with the Task tool, in the BACKGROUND (do not wait for it). Its prompt: "Run the shell command \`sleep ${seconds}; echo sub > sub-done.txt\`, wait for it, then reply with the one word SUBDONE." ` +
      "After you start it, reply with one line: the id of the subagent as you know it. Then end your turn. Do NOT wait for the subagent.",
    "1",
  );
  log("AFTER RUN 1: processes with the marker", short(withMarker(marker)));
  for (let waited = 0; waited < (seconds + 30) * 1000; waited += 2000) {
    await sleep(2000);
    const alive = withMarker(marker);
    const done = existsSync(join(work, "sub-done.txt"));
    log(`WATCH +${waited + 2000}ms: marker processes ${alive.length}, sub-done.txt ${done}`);
    if (done || alive.length === 0) break;
  }
  await sleep(5000);
  log("END: sub-done.txt exists", existsSync(join(work, "sub-done.txt")));
  await turn(
    "Did the subagent finish? Answer from what you know now, with no tool call. Reply with one line.",
    "after",
  );
}
log("update types seen", short(seen));
await agent.close?.();
await sleep(500);
log("AFTER CLOSE: processes with the marker", short(withMarker(marker)));
process.exit(0);
