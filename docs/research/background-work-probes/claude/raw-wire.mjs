// PROTOTYPE, not for a pull request. It reads the wire of the Claude Agent
// SDK for background work, with NO `@tanstack/ai-harness` session: one
// `query()` with an input that stays open, so the CLI process lives after
// its first turn. A result of this script has the label "ran, with no
// session".
//
//   node raw-wire.mjs bash|subagent|monitor|stop-task|kill|set-mode|message
//
// Environment: MODEL (default `haiku`), CLAUDE (default: `claude` on PATH),
// WAIT_MS (how long to read after the first turn, default 60000).
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { query } from "@anthropic-ai/claude-agent-sdk";

const which = process.argv[2] ?? "bash";
const claude = process.env.CLAUDE ?? execFileSync("which", ["claude"], { encoding: "utf8" }).trim();
const work = realpathSync(mkdtempSync(join(tmpdir(), "bg-raw-")));
const t0 = Date.now();
const at = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(5);
const log = (...parts) => console.log(`[${at()}s]`, ...parts);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const short = (value, max = 240) => {
  const text = typeof value === "string" ? value : (JSON.stringify(value) ?? "undefined");
  return text.length > max ? `${text.slice(0, max)}…` : text;
};

const PROMPTS = {
  bash: "Run the shell command `sleep 15; echo BGDONE` with the Bash tool, with run_in_background set to true. Then reply with exactly one word: STARTED. Do not wait for the command. When you later learn that the command ended, reply with exactly: ENDED.",
  subagent:
    'Start one subagent with the Agent tool (subagent_type "general-purpose", run_in_background true). Its prompt: "Run the shell command `sleep 15; echo SUBDONE` and then reply with the output." Then reply with exactly one word: STARTED. Do not wait for the subagent. When you later get its result, reply with exactly: ENDED.',
  monitor:
    "Use the Monitor tool to watch this shell command: `for i in 1 2 3; do sleep 6; echo TICK $i; done`. Then reply with exactly one word: STARTED. Each time the monitor reports a line, reply with exactly: SAW and the line.",
};
PROMPTS["stop-task"] = PROMPTS.bash.replace("sleep 15", "sleep 120");
PROMPTS.kill = PROMPTS.bash.replace("sleep 15", "sleep 123");
PROMPTS["set-mode"] = "Reply with exactly one word: READY. Do nothing else.";
PROMPTS.message = PROMPTS.bash.replace("sleep 15", "sleep 40");

/** An input stream of the SDK that stays open until `end()`. */
function inputQueue() {
  const items = [];
  let wake;
  let ended = false;
  return {
    push(item) {
      items.push(item);
      wake?.();
    },
    end() {
      ended = true;
      wake?.();
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        while (items.length > 0) yield items.shift();
        if (ended) return;
        await new Promise((resolve) => {
          wake = resolve;
        });
      }
    },
  };
}
const userMessage = (text) => ({
  type: "user",
  message: { role: "user", content: text },
  parent_tool_use_id: null,
});

const input = inputQueue();
input.push(userMessage(PROMPTS[which]));
let pid;
const run = query({
  prompt: input,
  options: {
    model: process.env.MODEL ?? "haiku",
    cwd: work,
    pathToClaudeCodeExecutable: claude,
    settingSources: ["user"],
    permissionMode: "bypassPermissions",
    allowDangerouslySkipPermissions: true,
    includePartialMessages: false,
    env: { ...process.env, DISABLE_AUTOUPDATER: "1" },
    stderr: (text) => log("stderr", short(text)),
    // The probe must know the pid of its own CLI: it must not stop another one.
    spawnClaudeCodeProcess: (options) => {
      const child = spawn(options.command, options.args, {
        cwd: options.cwd,
        env: options.env,
        stdio: ["pipe", "pipe", "pipe"],
        signal: options.signal,
      });
      pid = child.pid;
      child.stderr.on("data", (chunk) => log("stderr", short(String(chunk))));
      child.on("exit", (code, signal) => log(`THE CLI PROCESS ENDED code=${code} signal=${signal}`));
      return child;
    },
  },
});

/** One line for each frame: the fields that matter for background work. */
function describe(message) {
  const { type, subtype } = message;
  const head = subtype ? `${type}/${subtype}` : type;
  if (type === "system" && subtype === "init") {
    return `${head} session=${message.session_id} model=${message.model} permissionMode=${message.permissionMode} capabilities=${short(message.capabilities, 2000)} tools=${short(message.tools, 300)}`;
  }
  if (type === "system" && subtype === "commands_changed") {
    return `${head} (${message.commands.length} commands)`;
  }
  if (type === "system") {
    const { uuid: _uuid, session_id: _session, type: _type, ...rest } = message;
    return `${head} ${short(rest, 700)}`;
  }
  if (type === "assistant") {
    return `${head} parent=${message.parent_tool_use_id} ${short(
      message.message.content.map((part) =>
        part.type === "text"
          ? { text: part.text }
          : part.type === "tool_use"
            ? { tool_use: part.name, id: part.id, input: part.input }
            : { [part.type]: "…" },
      ),
      700,
    )}`;
  }
  if (type === "user") {
    const content = message.message?.content;
    return `${head} parent=${message.parent_tool_use_id} isSynthetic=${message.isSynthetic} origin=${short(message.origin)} ${short(content, 700)}`;
  }
  if (type === "result") {
    return `${head} is_error=${message.is_error} turns=${message.num_turns} origin=${short(message.origin)} uuids=${short(message.user_message_uuids ?? message.user_message_uuid)} result=${short(message.result, 200)}`;
  }
  const { uuid: _uuid, session_id: _session, ...rest } = message;
  return `${head} ${short(rest, 500)}`;
}

let results = 0;
const tasks = new Map();
const firstResult = Promise.withResolvers();
const reader = (async () => {
  for await (const message of run) {
    log(describe(message));
    if (message.type === "system" && message.subtype === "task_started") {
      tasks.set(message.task_id, message);
    }
    if (message.type === "result") {
      results += 1;
      if (results === 1) firstResult.resolve();
    }
  }
  log("THE STREAM OF THE SDK ENDED");
})().catch((error) => log("READER ERROR", String(error)));

await Promise.race([firstResult.promise, sleep(120_000)]);
log(`--- the first turn ended; tasks: ${short([...tasks.keys()])} ---`);

const waitMs = Number(process.env.WAIT_MS ?? 60_000);
if (which === "stop-task") {
  await sleep(3000);
  const [taskId] = tasks.keys();
  log(`CALL stopTask(${taskId})`);
  log("stopTask ->", short(await run.stopTask(taskId).catch(String)));
  await sleep(15_000);
} else if (which === "kill") {
  await sleep(3000);
  const sleeps = () => {
    try {
      return execFileSync("pgrep", ["-fl", "sleep 123"], { encoding: "utf8" }).trim();
    } catch {
      return "(none)";
    }
  };
  log("before the kill, `pgrep -fl \"sleep 123\"`:", short(sleeps()));
  log(`KILL the CLI of this probe (SIGKILL): pid ${pid}`);
  process.kill(pid, "SIGKILL");
  await sleep(5000);
  log("5 s after the kill, `pgrep -fl \"sleep 123\"`:", short(sleeps()));
  log("stopTask after the kill ->", short(await Promise.race([run.stopTask("x").catch(String), sleep(3000).then(() => "no answer in 3 s")])));
} else if (which === "set-mode") {
  for (const mode of ["plan", "default", "acceptEdits", "bypassPermissions"]) {
    log(`CALL setPermissionMode(${mode})`);
    log("setPermissionMode ->", short(await run.setPermissionMode(mode).catch(String)));
    await sleep(1500);
  }
  log("SEND a second message in the same process");
  input.push(
    userMessage(
      "Run the shell command `echo hi > made.txt` with the Bash tool, then reply with exactly one word: DONE.",
    ),
  );
  await sleep(40_000);
} else if (which === "message") {
  await sleep(4000);
  log("SEND a message of the person while only the background command runs");
  input.push(userMessage("Reply with exactly one word: PONG."));
  await sleep(waitMs);
} else {
  await sleep(waitMs);
}

log(`--- end: ${results} result frames ---`);
input.end();
await Promise.race([reader, sleep(8000)]);
run.close();
log(`pid of the CLI: ${pid}`);
process.exit(0);
