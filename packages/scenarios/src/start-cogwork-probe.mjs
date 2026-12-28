// The abilities that `start-cogwork.instance.test.ts` writes into a folder of its own, and the parts of
// that test that need the files, the processes or the network.
import { execFile } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

const abilityModule = JSON.stringify(new URL("./ability.mjs", import.meta.url).href);

export const probeHost = "probe.example";

/**
 * @typedef {object} ProbeVerbs
 * @property {() => Promise<string>} probeTitle
 * @property {() => ReadonlyArray<string>} probeHosts
 */

const probe = `
import { appendFileSync } from "node:fs";
import { ability } from ${abilityModule};

const record = (part, seen) =>
  appendFileSync(new URL("events.jsonl", import.meta.url), JSON.stringify({ part, seen }) + "\\n");

export default ability({
  prepare: (instance) => {
    record("prepare", instance.folder);
    instance.env = { ...instance.env, COGWORK_PROBE: "prepared" };
    instance.addHosts(
      { "${probeHost}": (_request, response) => response.end("the probe host") },
      { provider: "probe" },
    );
  },
  onStart: async (app) => {
    record("onStart", await app.evaluate((electron) => ({
      ready: electron.app.isReady(),
      windows: electron.BrowserWindow.getAllWindows().length,
    })));
  },
  onWindow: async (window) => {
    await window.addInitScript(() => {
      globalThis.scriptsBeforeProbe = document.scripts.length;
    });
    record("onWindow", window.url());
  },
  verbs: (context) => ({
    probeTitle: () => context.window.title(),
    probeHosts: () => context.instance.hostsOf("probe"),
  }),
  onReady: async (context) => {
    const readyState = await context.window.evaluate(() => document.readyState);
    record("onReady", { readyState, title: await context.cogwork.probeTitle() });
  },
  stop: (context) => record("stop", context.app.windows().length),
});
`;

const abilityOf = (parts) => `
import { ability } from ${abilityModule};
export default ability(${parts});
`;

export const abilityFiles = {
  "probe.mjs": probe,
  "same-verb.mjs": abilityOf(`{ verbs: () => ({ probeTitle: () => "a different title" }) }`),
  "same-host.mjs": abilityOf(
    `{ prepare: (instance) => instance.addHosts({ "api.github.com": () => {} }, { provider: "probe" }) }`,
  ),
  "failed-ready.mjs": abilityOf(`{ onReady: () => Promise.reject(new Error("The probe is not ready.")) }`),
};

/** @param {ReadonlyArray<keyof typeof abilityFiles>} names */
export const writeAbilityFolder = async (names) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-abilities-"));
  await Promise.all(names.map((name) => writeFile(path.join(folder, name), abilityFiles[name])));
  return folder;
};

/** @param {string} folder */
export const removeFolder = (folder) => rm(folder, { recursive: true, force: true });

/**
 * @param {string} abilityFolder
 * @returns {Promise<ReadonlyArray<{ part: string, seen: unknown }>>}
 */
export const readEvents = async (abilityFolder) =>
  (await readFile(path.join(abilityFolder, "events.jsonl"), "utf8")).trim().split("\n").map(JSON.parse);

/** @param {string} file */
export const exists = (file) =>
  access(file).then(
    () => true,
    () => false,
  );

/** @param {import("@playwright/test").ElectronApplication} app */
export const readMainProcess = (app) =>
  app.evaluate(() => ({ pid: process.pid, environment: { ...process.env } }));

/** @param {import("@playwright/test").Page} window */
export const scriptsBeforeProbe = (window) => window.evaluate(() => globalThis.scriptsBeforeProbe);

/**
 * Gets the text of a host with the proxy and the certificate of the instance.
 *
 * @param {Record<string, string | undefined>} environment
 * @param {string} host
 */
export const readThroughProxy = async (environment, host) => {
  const script = `process.stdout.write(await (await fetch("https://${host}/")).text())`;
  const { stdout } = await run(process.execPath, ["--input-type=module", "--eval", script], {
    env: environment,
  });
  return stdout;
};

const readProcesses = async () => {
  const { stdout } = await run("ps", ["-axo", "pid,ppid"]);
  return stdout
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.trim().split(/\s+/).map(Number))
    .map(([pid, parent]) => ({ pid, parent }));
};

const withDescendants = (processes, pid) => [
  pid,
  ...processes
    .filter(({ parent }) => parent === pid)
    .flatMap((child) => withDescendants(processes, child.pid)),
];

/**
 * @param {number} pid
 * @returns {Promise<ReadonlyArray<number>>}
 */
export const processTree = async (pid) => withDescendants(await readProcesses(), pid);

/**
 * @param {ReadonlyArray<number>} pids
 * @returns {Promise<ReadonlyArray<number>>}
 */
export const stillRunning = async (pids) => {
  const processes = await readProcesses();
  return pids.filter((pid) => processes.some((candidate) => candidate.pid === pid));
};
