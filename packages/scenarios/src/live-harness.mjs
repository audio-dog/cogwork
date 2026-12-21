import { execFile } from "node:child_process";
import { access, constants, readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

// Claude Code and Cursor keep the sign-in in the login keychain of macOS. A process finds that
// keychain through its home folder.
const keychains = "Library/Keychains";

// The key of each Harness is its name in the app. An instance gets a link to each `signIn` entry of
// the home folder of the person, not a copy: the CLI renews the sign-in in that place, and a copy
// leaves the person with a sign-in that the vendor replaced.
export const harnesses = {
  claude: {
    label: "Claude Code",
    cli: "claude",
    signIn: [keychains],
    signedIn: { args: ["auth", "status", "--json"], shows: /"loggedIn": true/, command: "claude auth login" },
    usageLimit: /You've hit your [a-z ]*limit/,
    hosts: ["api.anthropic.com", "platform.claude.com"],
  },
  "claude-ramp-router": {
    label: "Claude Code (Ramp Router)",
    cli: "claude",
    signIn: [],
    providerKey: { provider: "ramp-router", variable: "RAMP_ROUTER_API_KEY" },
    hosts: ["api.router.com"],
  },
  codex: {
    label: "Codex",
    cli: "codex",
    signIn: [".codex/auth.json"],
    signedIn: { args: ["login", "status"], shows: /Logged in/, command: "codex login" },
    hosts: [],
  },
  cursor: {
    label: "Cursor",
    cli: "agent",
    signIn: [keychains],
    signedIn: { args: ["status"], shows: /Logged in/, command: "agent login" },
    hosts: [".cursor.sh"],
  },
};

export const fakeHarness = { name: "claude", label: harnesses.claude.label };

const personEnvironment = () =>
  Object.fromEntries(
    ["HOME", "PATH", "USER", "LOGNAME", "TMPDIR"].flatMap((name) => {
      const value = process.env[name];
      return value === undefined ? [] : [[name, value]];
    }),
  );

const reachable = (file, mode) =>
  access(file, mode).then(
    () => true,
    () => false,
  );

const firstWhere = async (files, holds) => {
  const results = await Promise.all(files.map(holds));
  return files.find((_file, index) => results[index]);
};

// Codex writes its sign-in status to stderr.
const outputOf = (file, args) =>
  run(file, args, { env: personEnvironment(), timeout: 30_000 }).then(
    ({ stdout, stderr }) => `${stdout}${stderr}`.trim(),
    (error) => `${error.stdout ?? ""}${error.stderr ?? ""}`.trim(),
  );

const storedProviderKey = async (provider) => {
  const dataFolder = process.env.COGWORK_HOME ?? path.join(os.homedir(), ".cogwork");
  const store = await readFile(path.join(dataFolder, "credentials.json"), "utf8").then(
    JSON.parse,
    () => ({}),
  );
  return store.providerKeys?.find((entry) => entry.provider === provider)?.key;
};

const providerKeyOf = async (providerKey) => {
  if (providerKey === undefined) return undefined;
  return process.env[providerKey.variable] || (await storedProviderKey(providerKey.provider));
};

/**
 * @param {string} folder
 * @param {string} name
 * @returns {Promise<string | undefined>} The text of the CLI when a usage limit stopped it.
 */
export const usageLimitIn = async (folder, name) => {
  const pattern = harnesses[name].usageLimit;
  if (pattern === undefined) return undefined;
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const texts = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map((entry) => readFile(path.join(entry.parentPath, entry.name), "latin1")),
  );
  return texts.map((text) => pattern.exec(text)?.[0]).find((match) => match !== undefined);
};

/**
 * @typedef {object} LiveHarness
 * @property {string} name
 * @property {string} label
 * @property {string} cli The name of the CLI on `PATH`.
 * @property {string} cliPath The real CLI of the person.
 * @property {string} cliVersion
 * @property {string} home The home folder of the person.
 * @property {ReadonlyArray<string>} signIn
 * @property {ReadonlyArray<string>} hosts
 * @property {Record<string, string>} variables
 */

/**
 * Checks that this machine has the real CLI and the sign-in of the person for one Harness. It
 * starts no sign-in and makes no model call.
 *
 * @param {string} name
 * @returns {Promise<{ harness: LiveHarness } | { notRun: string }>}
 */
export const findLiveHarness = async (name) => {
  const harness = harnesses[name];
  const { signedIn, providerKey } = harness;
  const home = os.homedir();
  const cliPath = await firstWhere(
    (process.env.PATH ?? "").split(":").map((folder) => path.join(folder, harness.cli)),
    (file) => reachable(file, constants.X_OK),
  );
  const canAsk = cliPath !== undefined && signedIn !== undefined;
  const status = canAsk ? await outputOf(cliPath, signedIn.args) : "";
  const missingEntry = await firstWhere(
    harness.signIn.map((entry) => path.join(home, entry)),
    async (file) => !(await reachable(file, constants.F_OK)),
  );
  const key = await providerKeyOf(providerKey);
  const problem = [
    {
      holds: cliPath === undefined,
      reason: `\`${harness.cli}\` is not on the PATH. Install ${harness.label}.`,
    },
    {
      holds: canAsk && !signedIn.shows.test(status),
      reason: `${harness.label} has no sign-in on this machine. The person runs \`${signedIn?.command}\`.`,
    },
    {
      holds: missingEntry !== undefined,
      reason: `${harness.label} keeps its sign-in in a place that a live run does not know: ${missingEntry} does not exist.`,
    },
    {
      holds: providerKey !== undefined && !key,
      reason: `${harness.label} has no key. Set ${providerKey?.variable}, or store the key with \`cogwork login key --provider ${providerKey?.provider}\`.`,
    },
  ].find(({ holds }) => holds);
  if (problem !== undefined) return { notRun: problem.reason };
  const keyVariables = providerKey === undefined ? [] : [[providerKey.variable, key]];
  return {
    harness: {
      name,
      label: harness.label,
      cli: harness.cli,
      cliPath,
      cliVersion: await outputOf(cliPath, ["--version"]),
      home,
      signIn: harness.signIn,
      hosts: harness.hosts,
      variables: Object.fromEntries([
        // Claude Code finds its keychain entry by the name of the user.
        ["USER", os.userInfo().username],
        ...keyVariables,
      ]),
    },
  };
};
