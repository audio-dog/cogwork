// PROTOTYPE for issue 1748, not for main.
//
// Cases 3 to 5: one real turn on Claude Code, to record `rate_limit_event`,
// `api_retry`, and the messages at the end of the turn. It reads the limits
// before and after the turn.
//
// It uses a small amount of usage: one short prompt, no tools, one model call.
//
//   node claude-turn.mjs [label]
//
// Environment:
//   CLAUDE            the CLI to start (default: `claude` on PATH)
//   MODEL             default `haiku`
//   SETTING_SOURCES   comma list for `settingSources` (default: `user`)
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { query, USAGE_LIMIT_ERROR_PREFIXES } from "@anthropic-ai/claude-agent-sdk";

const label = process.argv[2] ?? "host-login";
const claude = process.env.CLAUDE ?? execFileSync("which", ["claude"], { encoding: "utf8" }).trim();
const work = realpathSync(mkdtempSync(join(tmpdir(), "usage-turn-")));
const t0 = performance.now();
const elapsed = () => Math.round(performance.now() - t0);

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

const textOf = (message) =>
  (message.message?.content ?? [])
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");

/** The parts of a message that the limit signal needs, with no session id. */
function record(message) {
  const base = {
    atMs: elapsed(),
    type: message.type,
    ...(message.subtype ? { subtype: message.subtype } : {}),
  };
  if (message.type === "rate_limit_event") return { ...base, rate_limit_info: message.rate_limit_info };
  if (message.type === "system" && message.subtype === "api_retry") {
    const { uuid: _uuid, session_id: _session, ...rest } = message;
    return { ...base, ...rest };
  }
  if (message.type === "assistant") {
    const text = textOf(message);
    return {
      ...base,
      error: message.error ?? null,
      model: message.message?.model,
      stop_reason: message.message?.stop_reason ?? null,
      text: text.slice(0, 300),
      usageLimitPrefix: USAGE_LIMIT_ERROR_PREFIXES.find((prefix) => text.startsWith(prefix)) ?? null,
    };
  }
  if (message.type === "result") {
    const {
      uuid: _uuid,
      session_id: _session,
      modelUsage: _modelUsage,
      permission_denials: _denials,
      ...rest
    } = message;
    return {
      ...base,
      ...rest,
      result: typeof rest.result === "string" ? rest.result.slice(0, 300) : rest.result,
    };
  }
  return base;
}

const slimUsage = (usage) => ({
  subscription_type: usage.subscription_type,
  rate_limits_available: usage.rate_limits_available,
  session: usage.session,
  rate_limits: usage.rate_limits && {
    five_hour: usage.rate_limits.five_hour,
    seven_day: usage.rate_limits.seven_day,
    seven_day_opus: usage.rate_limits.seven_day_opus,
    seven_day_sonnet: usage.rate_limits.seven_day_sonnet,
    model_scoped: usage.rate_limits.model_scoped,
    limits: usage.rate_limits.limits,
    extra_usage: usage.rate_limits.extra_usage,
    spend: usage.rate_limits.spend && {
      percent: usage.rate_limits.spend.percent,
      severity: usage.rate_limits.spend.severity,
      used: usage.rate_limits.spend.used,
      limit: usage.rate_limits.spend.limit,
    },
  },
});

const stderrLines = [];
const records = [];
const input = inputQueue();
const run = query({
  prompt: input,
  options: {
    cwd: work,
    model: process.env.MODEL ?? "haiku",
    pathToClaudeCodeExecutable: claude,
    settingSources: (process.env.SETTING_SOURCES ?? "user").split(",").filter(Boolean),
    persistSession: false,
    strictMcpConfig: true,
    mcpServers: {},
    settings: { disableAllHooks: true },
    settingsDelivery: "initialize",
    tools: [],
    maxTurns: 1,
    stderr: (text) => stderrLines.push(text.trim().slice(0, 400)),
  },
});

let resultSeen;
const resultDone = new Promise((resolve) => {
  resultSeen = resolve;
});
let streamError = null;
const reader = (async () => {
  try {
    for await (const message of run) {
      records.push(record(message));
      if (message.type === "result") resultSeen();
    }
  } catch (error) {
    // The SDK throws from the stream when the CLI exits after an error result.
    streamError = {
      atMs: elapsed(),
      message: String(error?.message ?? error).slice(0, 400),
      errorClass: error?.errorClass ?? null,
    };
    resultSeen();
  }
})();

const readUsage = async () => {
  const startedAt = elapsed();
  try {
    const usage = await run.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({
      skipBehaviors: true,
    });
    return { tookMs: elapsed() - startedAt, ...slimUsage(usage) };
  } catch (error) {
    return { tookMs: elapsed() - startedAt, error: String(error?.message ?? error) };
  }
};

const report = { label, cli: claude, sdk: "0.3.349", model: process.env.MODEL ?? "haiku" };
const account =
  (
    await run
      .initializationResult()
      .catch((error) => ({ account: { initializeError: String(error?.message ?? error).slice(0, 300) } }))
  ).account ?? {};
report.account = {
  ...account,
  ...(account.email ? { email: "<redacted>" } : {}),
  ...(account.organization ? { organization: "<redacted>" } : {}),
};
report.usageBefore = await readUsage();
report.promptSentAtMs = elapsed();
input.push({
  type: "user",
  message: { role: "user", content: "Reply with the one word: ok" },
  parent_tool_use_id: null,
});

let deadline;
const finished = await Promise.race([
  resultDone.then(() => "result"),
  new Promise((resolve) => {
    deadline = setTimeout(() => resolve("deadline of 120 s"), 120_000);
  }),
]);
clearTimeout(deadline);
report.turnEnded = finished;
report.turnEndedAtMs = elapsed();
report.usageAfter = await readUsage();
input.end();
await Promise.race([reader, new Promise((resolve) => setTimeout(resolve, 5000))]);
run.close?.();
report.streamError = streamError;
report.messages = records;
report.stderr = stderrLines.slice(0, 20);
mkdirSync(new URL("./evidence/", import.meta.url), { recursive: true });
writeFileSync(
  new URL(`./evidence/claude-turn-${label}.json`, import.meta.url),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
process.exit(0);
