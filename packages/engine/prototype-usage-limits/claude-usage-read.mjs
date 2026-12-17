// PROTOTYPE for issue 1748, not for main.
//
// Cases 1 and 2: the limit read of Claude Code (`get_usage`) on a process that
// gets no prompt. It starts the real `claude` CLI through the Claude Agent SDK,
// sends no user message, reads the limits two times, and closes the process.
//
//   node claude-usage-read.mjs [label]
//
// Environment:
//   CLAUDE            the CLI to start (default: `claude` on PATH)
//   SETTING_SOURCES   comma list for `settingSources` (default: `user`)
//   LEAN=1            start no MCP server and run no hook
//   Any credential variable that the CLI reads (ANTHROPIC_API_KEY,
//   CLAUDE_CODE_OAUTH_TOKEN) goes to the CLI unchanged.
//
// The output has no e-mail address and no organization name.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { query } from "@anthropic-ai/claude-agent-sdk";

const label = process.argv[2] ?? "host-login";
const claude = process.env.CLAUDE ?? execFileSync("which", ["claude"], { encoding: "utf8" }).trim();
const work = realpathSync(mkdtempSync(join(tmpdir(), "usage-read-")));
const t0 = performance.now();
const elapsed = () => Math.round(performance.now() - t0);

/** An input stream that stays open and gives no message until `end()`. */
function emptyInput() {
  let finish;
  const done = new Promise((resolve) => {
    finish = resolve;
  });
  return {
    end: () => finish(),
    async *[Symbol.asyncIterator]() {
      await done;
    },
  };
}

/** The resident memory, in MB, of each process below this one. */
function childMemory() {
  const table = execFileSync("ps", ["-axo", "pid=,ppid=,rss=,comm="], { encoding: "utf8" });
  const rows = table
    .trim()
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .map(([pid, ppid, rss, ...comm]) => ({
      pid: Number(pid),
      ppid: Number(ppid),
      rss: Number(rss),
      comm: comm.join(" "),
    }));
  const below = [];
  const walk = (parent) => {
    for (const row of rows.filter((entry) => entry.ppid === parent)) {
      below.push({ pid: row.pid, rssMb: Math.round(row.rss / 1024), comm: row.comm.split("/").at(-1) });
      walk(row.pid);
    }
  };
  walk(process.pid);
  return below.filter((row) => row.comm !== "ps");
}

/** JSON with the keys of each object in order, so that two reads compare by value. */
const stable = (value) =>
  JSON.stringify(value, (_key, entry) =>
    entry && typeof entry === "object" && !Array.isArray(entry)
      ? Object.fromEntries(Object.entries(entry).sort(([left], [right]) => left.localeCompare(right)))
      : entry,
  );

const redactAccount = (account) => ({
  ...account,
  ...(account.email === undefined ? {} : { email: "<redacted>" }),
  ...(account.organization === undefined ? {} : { organization: "<redacted>" }),
});

const stderrLines = [];
const messages = [];
const input = emptyInput();
const run = query({
  prompt: input,
  options: {
    cwd: work,
    pathToClaudeCodeExecutable: claude,
    settingSources: (process.env.SETTING_SOURCES ?? "user").split(",").filter(Boolean),
    persistSession: false,
    ...(process.env.LEAN === "1"
      ? {
          strictMcpConfig: true,
          mcpServers: {},
          settings: { disableAllHooks: true },
          settingsDelivery: "initialize",
        }
      : {}),
    stderr: (text) => stderrLines.push(text.trim().slice(0, 400)),
  },
});

// The stream must be read, or the control replies do not come.
const reader = (async () => {
  for await (const message of run) {
    messages.push({ atMs: elapsed(), type: message.type, subtype: message.subtype ?? null });
  }
})();

const report = { label, cli: claude, sdk: "0.3.349", steps: [] };
const step = async (name, action) => {
  const startedAt = elapsed();
  try {
    const value = await action();
    report.steps.push({ name, startedAtMs: startedAt, tookMs: elapsed() - startedAt, ok: true, value });
    return value;
  } catch (error) {
    report.steps.push({
      name,
      startedAtMs: startedAt,
      tookMs: elapsed() - startedAt,
      ok: false,
      error: String(error?.message ?? error),
    });
    return undefined;
  }
};

const readUsage = async () => {
  const usage = await run.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true });
  return usage;
};

const deadline = setTimeout(() => {
  console.error("DEADLINE: no answer in 60 s");
  writeOut();
  process.exit(2);
}, 60_000);

function writeOut() {
  report.messages = messages;
  report.stderr = stderrLines.slice(0, 20);
  report.totalMs = elapsed();
  mkdirSync(new URL("./evidence/", import.meta.url), { recursive: true });
  writeFileSync(
    new URL(`./evidence/claude-usage-read-${label}.json`, import.meta.url),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  console.log(JSON.stringify(report, null, 2));
}

const init = await step("initialize", async () => {
  const result = await run.initializationResult();
  return {
    account: redactAccount(result.account ?? {}),
    models: (result.models ?? []).map((model) => model.value),
    keys: Object.keys(result),
  };
});
void init;
await step("memory after initialize", async () => childMemory());
const first = await step("get_usage, first", readUsage);
const second = await step("get_usage, second", readUsage);
await step("memory after the reads", async () => childMemory());
await step("same usage before and after", async () => ({
  sameRateLimits: stable(first?.rate_limits) === stable(second?.rate_limits),
  sessionCostUsd: second?.session?.total_cost_usd,
  sessionModels: Object.keys(second?.session?.model_usage ?? {}),
}));

input.end();
await step("close", async () => {
  await Promise.race([reader, new Promise((resolve) => setTimeout(resolve, 5000))]);
  run.close?.();
  return { messagesSeen: messages.length };
});
clearTimeout(deadline);
writeOut();
process.exit(0);
