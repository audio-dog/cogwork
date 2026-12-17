// PROTOTYPE for issue 1748, not for main.
//
// Case 9: the limit read of Cursor. The Cursor SDK reports no limits, so the
// read is the internal address of the Cursor dashboard that t3code reads
// (`packages/provider-cursor/src/server/usageLimits.ts` and `apiKey.ts`):
//
//   1. POST /auth/exchange_user_api_key      the API key gives an access token
//   2. POST /aiserver.v1.DashboardService/GetCurrentPeriodUsage
//
// It starts no agent and sends no prompt. The key and the token are never
// printed.
//
//   node cursor-usage-read.mjs browser     the key of the browser sign-in of the earlier probes
//   node cursor-usage-read.mjs pasted      the key in CURSOR_API_KEY
//   node cursor-usage-read.mjs not-valid   a key that is not valid, and a token that is not valid
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ENDPOINT = "https://api2.cursor.sh";
/** The store of `cursor-credential.mjs` of the earlier probes. It is outside each repository. */
const SIGN_IN_FILE = join(homedir(), ".cogwork-probe", "cursor-sdk", "sign-in.json");
const which = process.argv[2] ?? "browser";
const t0 = performance.now();
const elapsed = () => Math.round(performance.now() - t0);

async function credential() {
  if (which === "not-valid") return { apiKey: "key_not_a_real_key_for_prototype_1748", method: "not valid" };
  if (which === "pasted") {
    const apiKey = process.env.CURSOR_API_KEY?.trim();
    if (!apiKey) throw new Error("Set CURSOR_API_KEY.");
    return { apiKey, method: "pasted key" };
  }
  const { FileCredentialStore } = await import("@cursor/sdk");
  const stored = await new FileCredentialStore(SIGN_IN_FILE).load();
  if (!stored) throw new Error("No stored browser sign-in.");
  return { apiKey: stored.apiKey, method: "browser sign-in", expiresAtMs: stored.apiKeyExpiresAtMs };
}

/** One POST with a bearer value and an empty JSON object, with a deadline of 10 seconds. */
async function post(path, bearer, headers = {}) {
  const startedAt = elapsed();
  try {
    const response = await fetch(`${ENDPOINT}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json", ...headers },
      body: "{}",
      signal: AbortSignal.timeout(10_000),
    });
    const text = await response.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = text.slice(0, 300);
    }
    return { tookMs: elapsed() - startedAt, status: response.status, body };
  } catch (error) {
    return { tookMs: elapsed() - startedAt, failed: `${error.name}: ${error.message}` };
  }
}

const usageHeaders = { "connect-protocol-version": "1", "x-cursor-client-type": "cli" };
const report = { which };
try {
  const { apiKey, method, expiresAtMs } = await credential();
  report.method = method;
  report.keyExpiresAt = expiresAtMs === undefined ? null : new Date(expiresAtMs).toISOString();
  const exchange = await post("/auth/exchange_user_api_key", apiKey);
  const token = typeof exchange.body === "object" ? exchange.body?.accessToken : undefined;
  report.exchange = {
    tookMs: exchange.tookMs,
    status: exchange.status,
    failed: exchange.failed,
    // The body of a success holds the token: keep only the names of its fields.
    body: token ? { fields: Object.keys(exchange.body) } : exchange.body,
  };
  if (token) {
    report.usageFirst = await post(
      "/aiserver.v1.DashboardService/GetCurrentPeriodUsage",
      token,
      usageHeaders,
    );
    report.usageSecond = await post(
      "/aiserver.v1.DashboardService/GetCurrentPeriodUsage",
      token,
      usageHeaders,
    );
    report.sameUsageBeforeAndAfter =
      JSON.stringify(report.usageFirst.body) === JSON.stringify(report.usageSecond.body);
  }
  if (which === "not-valid") {
    report.usageWithATokenThatIsNotValid = await post(
      "/aiserver.v1.DashboardService/GetCurrentPeriodUsage",
      "token_not_a_real_token_for_prototype_1748",
      usageHeaders,
    );
  }
} catch (error) {
  report.failed = String(error.message);
}
report.totalMs = elapsed();
mkdirSync(new URL("./evidence/", import.meta.url), { recursive: true });
writeFileSync(
  new URL(`./evidence/cursor-usage-read-${which}.json`, import.meta.url),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
process.exit(0);
