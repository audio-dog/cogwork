import { execFile } from "node:child_process";
import { chmod, mkdir, mkdtemp, readdir, readFile, readlink, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

const timeout = 30_000;

const liveCommand = path.join(import.meta.dirname, "live.mjs");
const liveDirectory = path.resolve(import.meta.dirname, "../.live");

/** @param {string} folder */
export const removeFolder = (folder) => rm(folder, { recursive: true, force: true });

/**
 * @param {string} folder
 * @param {Record<string, string>} files The text of each file, by its path in the folder.
 */
export const writeFiles = async (folder, files) => {
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(folder, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
  }
};

/** @param {Record<string, string>} files */
export const createFolder = async (files) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-live-"));
  await writeFiles(folder, files);
  return folder;
};

/**
 * @param {string} folder
 * @param {string} name
 * @param {string} script The lines of a shell script.
 */
export const writeProgram = async (folder, name, script) => {
  await writeFiles(folder, { [name]: `#!/bin/sh\n${script}\n` });
  await chmod(path.join(folder, name), 0o755);
};

/** @param {string} file */
export const readText = (file) => readFile(file, "utf8");

/** @param {string} file */
export const readJson = async (file) => JSON.parse(await readText(file));

/** @param {string} folder */
export const filesIn = async (folder) => {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)))
    .toSorted();
};

/** @param {string} file */
export const linkTarget = (file) => readlink(file);

// `requireBuild` and `electronBinary` of `instance.mjs` read these two files. The CI job `test` has no
// built app.
export const unbuiltApp = {
  "apps/desktop/out/main/index.js": "",
  "apps/desktop/node_modules/electron/index.js": 'module.exports = "/usr/bin/false";\n',
};

/**
 * `instance.mjs` reads `COGWORK_SCENARIO_APP_DIR` at its import, so a test sets the variable first.
 *
 * @param {import("./live-harness.mjs").LiveHarness} live
 */
export const prepareLiveInstance = async (live) => {
  const { prepareInstance } = await import("./instance.mjs");
  return prepareInstance(live);
};

/**
 * @param {string} proxyUrl
 * @param {string} address
 * @returns {Promise<number | undefined>} The status that the proxy answers.
 */
export const connectThrough = (proxyUrl, address) => {
  const { hostname, port } = new URL(proxyUrl);
  const { promise, resolve, reject } = Promise.withResolvers();
  http
    .request({ hostname, port, method: "CONNECT", path: address, timeout })
    .on("connect", (response, socket) => {
      socket.destroy();
      resolve(response.statusCode);
    })
    .on("error", reject)
    .end();
  return promise;
};

/**
 * @param {string} folder
 * @param {Record<string, string>} files
 */
export const commitFiles = async (folder, files) => {
  const git = (...args) => run("git", args, { cwd: folder, timeout });
  await git("init", "--quiet");
  await writeFiles(folder, files);
  await git("add", ".");
  const person = ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false"];
  await git(...person, "commit", "--quiet", "-m", "The files of the test");
};

/**
 * Runs `live.mjs` for the Harness `codex` with no `codex` on the `PATH`, so it cannot start a real one.
 *
 * @param {string} folder The folder of the test. Its name is the name of the Scenario.
 * @param {Record<string, string>} variables
 */
export const runLive = async (folder, variables) => {
  const name = path.basename(folder);
  const scenario = path.join(folder, `${name}.scenario.mjs`);
  await writeFile(scenario, "");
  const env = { HOME: folder, PATH: "/usr/bin:/bin", ...variables };
  const { code, stderr } = await run(process.execPath, [liveCommand, scenario, "--harness", "codex"], {
    env,
    timeout,
  }).then(
    (output) => ({ code: 0, ...output }),
    (error) => error,
  );
  const results = path.join(liveDirectory, name);
  const files = await filesIn(results).catch(() => []);
  const result = files.includes("codex/result.json")
    ? await readJson(path.join(results, "codex/result.json"))
    : undefined;
  await removeFolder(results);
  return { code, stderr, files, result };
};
