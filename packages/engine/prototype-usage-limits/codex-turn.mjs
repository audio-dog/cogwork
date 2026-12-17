// PROTOTYPE for issue 1748, not for main.
//
// Case 7: one real turn on `codex app-server`, to record
// `account/rateLimits/updated` and the notifications at the end of the turn.
// It reads the limits before and after the turn.
//
// It uses a small amount of usage: one short prompt on a thread that Codex
// does not keep.
//
//   node codex-turn.mjs [label]
//
// Environment:
//   CODEX            the CLI to start (default: `codex` on PATH)
//   CODEX_HOME       the folder of the account (default: the folder of the person)
//   MODEL_PROVIDER   `modelProvider` of `thread/start` (default: of the configuration)
//   MODEL            `model` of `thread/start` (default: of the configuration)
//   EFFORT           the reasoning effort of the turn (default: `low`)
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { startAppServer } from "./codex-app-server.mjs";

const label = process.argv[2] ?? "host-login";
const work = realpathSync(mkdtempSync(join(tmpdir(), "usage-turn-")));
const t0 = performance.now();
const elapsed = () => Math.round(performance.now() - t0);

/** The methods whose full parameters the report keeps. */
const kept = new Set([
  "account/rateLimits/updated",
  "thread/tokenUsage/updated",
  "error",
  "turn/completed",
  "turn/started",
]);
const notifications = [];
let turnCompleted;
const turnDone = new Promise((resolve) => {
  turnCompleted = resolve;
});
const server = startAppServer({
  codex: process.env.CODEX ?? "codex",
  onNotification: (message) => {
    notifications.push({
      atMs: elapsed(),
      method: message.method,
      ...(kept.has(message.method) ? { params: message.params } : {}),
    });
    if (message.method === "turn/completed") turnCompleted();
  },
});

const report = {
  label,
  codexHome: process.env.CODEX_HOME ? "<set>" : "<default>",
  modelProvider: process.env.MODEL_PROVIDER ?? "<configuration>",
};
const readLimits = async () => {
  const startedAt = elapsed();
  try {
    const result = await server.call("account/rateLimits/read");
    return {
      tookMs: elapsed() - startedAt,
      rateLimits: result.rateLimits,
      limitIds: Object.keys(result.rateLimitsByLimitId ?? {}),
    };
  } catch (error) {
    return { tookMs: elapsed() - startedAt, error: error.rpc ?? String(error.message) };
  }
};

try {
  await server.initialize();
  const account = await server.call("account/read", { refreshToken: false });
  report.account = {
    type: account.account?.type ?? null,
    planType: account.account?.planType ?? null,
    requiresOpenaiAuth: account.requiresOpenaiAuth,
  };
  report.limitsBefore = await readLimits();
  const started = await server.call("thread/start", {
    cwd: work,
    ephemeral: true,
    approvalPolicy: "never",
    sandbox: "read-only",
    ...(process.env.MODEL_PROVIDER ? { modelProvider: process.env.MODEL_PROVIDER } : {}),
    ...(process.env.MODEL ? { model: process.env.MODEL } : {}),
  });
  report.thread = { model: started.model, modelProvider: started.modelProvider };
  report.promptSentAtMs = elapsed();
  await server.call("turn/start", {
    threadId: started.thread.id,
    input: [{ type: "text", text: "Reply with the one word: ok" }],
    effort: process.env.EFFORT ?? "low",
  });
  let deadline;
  report.turnEnded = await Promise.race([
    turnDone.then(() => "turn/completed"),
    new Promise((resolve) => {
      deadline = setTimeout(() => resolve("deadline of 120 s"), 120_000);
    }),
  ]);
  clearTimeout(deadline);
  report.turnEndedAtMs = elapsed();
  report.limitsAfter = await readLimits();
} catch (error) {
  report.failed = error.rpc ?? String(error.message);
}
report.exit = await server.stop();
report.notifications = notifications;
report.stderr = server.stderr.slice(0, 20);
mkdirSync(new URL("./evidence/", import.meta.url), { recursive: true });
writeFileSync(
  new URL(`./evidence/codex-turn-${label}.json`, import.meta.url),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
process.exit(0);
