// PROTOTYPE for issue 1748, not for main.
//
// Case 6: the limit read of Codex (`account/rateLimits/read`) on an app-server
// that starts no thread. It sends no prompt.
//
//   node codex-rate-limits-read.mjs [label]
//
// Environment:
//   CODEX        the CLI to start (default: `codex` on PATH)
//   CODEX_HOME   the folder of the account (default: the folder of the person)
//
// The output has no e-mail address.
import { mkdirSync, writeFileSync } from "node:fs";

import { memoryMb, startAppServer } from "./codex-app-server.mjs";

const label = process.argv[2] ?? "host-login";
const t0 = performance.now();
const elapsed = () => Math.round(performance.now() - t0);
const notifications = [];
const server = startAppServer({
  codex: process.env.CODEX ?? "codex",
  onNotification: (message) =>
    notifications.push({ atMs: elapsed(), method: message.method, params: message.params }),
});

const report = { label, codexHome: process.env.CODEX_HOME ? "<set>" : "<default>", steps: [] };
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
      error: error.rpc ?? String(error.message),
    });
    return undefined;
  }
};

const redactAccount = (result) =>
  result?.account?.email === undefined
    ? result
    : { ...result, account: { ...result.account, email: "<redacted>" } };

await step("initialize", async () => {
  const result = await server.initialize();
  return { userAgent: result.userAgent, keys: Object.keys(result) };
});
await step("account/read", async () =>
  redactAccount(await server.call("account/read", { refreshToken: false })),
);
await step("memory before the reads", async () => memoryMb(server.pid));
const first = await step("account/rateLimits/read, first", () => server.call("account/rateLimits/read"));
const second = await step("account/rateLimits/read, second", () => server.call("account/rateLimits/read"));
await step("memory after the reads", async () => memoryMb(server.pid));
await step("same limits before and after", async () => JSON.stringify(first) === JSON.stringify(second));
await step("stop", () => server.stop());

report.notifications = notifications;
report.stderr = server.stderr.slice(0, 20);
report.totalMs = elapsed();
mkdirSync(new URL("./evidence/", import.meta.url), { recursive: true });
writeFileSync(
  new URL(`./evidence/codex-rate-limits-read-${label}.json`, import.meta.url),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
process.exit(0);
