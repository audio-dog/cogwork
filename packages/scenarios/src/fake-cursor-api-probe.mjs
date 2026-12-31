import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import cursorApi from "./abilities/cursor-api.mjs";
import { makeFakeCursorApi } from "./fake-cursor-api.mjs";
import { startFakeNetwork } from "./fake-network.mjs";

const run = promisify(execFile);

/** @param {Record<string, import("./fake-cursor-api.mjs").CursorAccount>} accounts */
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
const post = async (path, authorization) => {
  const response = await fetch("https://api2.cursor.sh" + path, {
    method: "POST",
    headers: { authorization, "content-type": "application/json" },
    body: "{}",
  });
  return { status: response.status, body: await response.json() };
};
const exchangeKey = (authorization) => post("/auth/exchange_user_api_key", authorization);
const readUsage = (token) => post("/aiserver.v1.DashboardService/GetCurrentPeriodUsage", "Bearer " + token);
const check = async (key) => {
  const exchange = await exchangeKey("Bearer " + key);
  const { accessToken } = exchange.body;
  return { exchange, usage: accessToken === undefined ? undefined : await readUsage(accessToken) };
};
const refusedHost = await fetch("https://provider.invalid/").then(() => "answered", () => "failed");
const checks = Object.fromEntries(
  await Promise.all(process.argv.slice(1).map(async (key) => [key, await check(key)])),
);
const keyWithNoScheme = await exchangeKey(process.argv[1]);
const unknownToken = await readUsage("a-token-that-no-exchange-gave");
const otherPath = await post("/auth/other", "Bearer a-key");
process.stdout.write(JSON.stringify({ refusedHost, checks, keyWithNoScheme, unknownToken, otherPath }));
`;

/** @typedef {{ status: number, body: Record<string, unknown> }} Answer */

/**
 * @param {Record<string, string | undefined>} environment
 * @param {ReadonlyArray<string>} keys
 * @returns {Promise<{
 *   refusedHost: "answered" | "failed",
 *   checks: Record<string, { exchange: Answer, usage?: Answer }>,
 *   keyWithNoScheme: Answer,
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

export const hostsOfPrepare = async (options) => {
  const added = {};
  const addHosts = (hosts, { provider }) => Object.assign(added, { [provider]: Object.keys(hosts) });
  await cursorApi.prepare({ addHosts }, options);
  return added;
};
