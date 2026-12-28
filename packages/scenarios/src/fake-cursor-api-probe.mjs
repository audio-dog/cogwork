import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import cursorApi from "./abilities/cursor-api.mjs";
import { makeFakeCursorApi } from "./fake-cursor-api.mjs";
import { startFakeNetwork } from "./fake-network.mjs";

const run = promisify(execFile);

/** @param {Record<string, import("./fake-cursor-api.mjs").CursorAccount>} accounts The account of each key. */
export const startCursorNetwork = async (accounts) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-cursor-api-"));
  const network = await startFakeNetwork(path.join(folder, "network"), {
    "api2.cursor.sh": makeFakeCursorApi({ accountOf: (key) => accounts[key] }),
  });
  return {
    environment: network.environment,
    refused: network.refused,
    close: async () => {
      await network.close();
      await rm(folder, { recursive: true, force: true });
    },
  };
};

const client = `
const post = async (path, bearer) => {
  const response = await fetch("https://api2.cursor.sh" + path, {
    method: "POST",
    headers: { authorization: "Bearer " + bearer, "content-type": "application/json" },
    body: "{}",
  });
  return { status: response.status, body: await response.json() };
};
const readUsage = (token) => post("/aiserver.v1.DashboardService/GetCurrentPeriodUsage", token);
const check = async (key) => {
  const exchange = await post("/auth/exchange_user_api_key", key);
  const { accessToken } = exchange.body;
  return { exchange, usage: accessToken === undefined ? undefined : await readUsage(accessToken) };
};
const refusedHost = await fetch("https://provider.invalid/").then(() => "answered", () => "failed");
const checks = {};
for (const key of process.argv.slice(1)) checks[key] = await check(key);
const unknownToken = await readUsage("a-token-that-no-exchange-gave");
const otherPath = await post("/auth/other", "key");
process.stdout.write(JSON.stringify({ refusedHost, checks, unknownToken, otherPath }));
`;

/** @typedef {{ status: number, body: Record<string, unknown> }} Answer */

/**
 * One Node process with `environment` asks `https://provider.invalid/`, and then checks the Cursor
 * account of each key.
 *
 * @param {Record<string, string | undefined>} environment
 * @param {ReadonlyArray<string>} keys
 * @returns {Promise<{
 *   refusedHost: "answered" | "failed",
 *   checks: Record<string, { exchange: Answer, usage?: Answer }>,
 *   unknownToken: Answer,
 *   otherPath: Answer,
 * }>}
 */
export const runCursorClient = async (environment, keys) => {
  const { stdout } = await run(process.execPath, ["--input-type=module", "--eval", client, ...keys], {
    env: environment,
    timeout: 30_000,
  });
  return JSON.parse(stdout);
};

/** The hosts that the part `prepare` of the ability adds, for each provider. */
export const hostsOfPrepare = async (options) => {
  const added = {};
  const addHosts = (hosts, { provider }) => Object.assign(added, { [provider]: Object.keys(hosts) });
  await cursorApi.prepare({ addHosts }, options);
  return added;
};
