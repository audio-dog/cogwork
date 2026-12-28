import { access, chmod, lstat, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { loadAbilities } from "./ability.mjs";
import { makeFakeGitHub } from "./fake-github.mjs";
import { startFakeNetwork } from "./fake-network.mjs";
import { reachesHost } from "./live-run.ts";

const repository = path.resolve(import.meta.dirname, "../../..");
const appCheckout = process.env.COGWORK_SCENARIO_APP_DIR ?? repository;
const desktop = path.join(appCheckout, "apps/desktop");

// The name of each Harness CLI, and the fake CLI that answers for it. A fake CLI makes no model call.
const fakeClis = {
  claude: "packages/claude-code/src/fixtures/fake-claude.mjs",
  codex: "packages/codex-cli/src/fixtures/fake-codex.mjs",
  agent: "packages/cursor-acp/src/fixtures/fake-cursor-agent.mjs",
};

const displayVariables = ["DISPLAY", "XAUTHORITY", "WAYLAND_DISPLAY", "XDG_RUNTIME_DIR"];

const writeExecutable = async (file, contents) => {
  await writeFile(file, contents);
  await chmod(file, 0o755);
};

const electronBinary = () => createRequire(path.join(desktop, "package.json"))("electron");

const requireBuild = () =>
  access(path.join(desktop, "out/main/index.js")).catch(() => {
    throw new Error(
      `${appCheckout} has no build of the desktop app. Build it: pnpm --filter @cogwork/desktop build`,
    );
  });

/**
 * @typedef {object} Instance
 * @property {string} folder The instance folder. It holds each file of the instance.
 * @property {string} bin The folder of the fake CLIs and of the programs of `makeProgram` (`system-calls.mjs`).
 * @property {string} home
 * @property {string} dataFolder The Data folder of the instance.
 * @property {string[]} path The folders of the `PATH`.
 * @property {Record<string, string>} env The variables of the launch. The Data folder, `HOME`, the `PATH`
 *   and the variables of the proxy come after them.
 * @property {string[]} args The arguments of the launch. The first one is the folder of the app.
 * @property {(hosts: Record<string, import("node:http").RequestListener>, options: { provider: string }) => void} addHosts
 *   Adds fake hosts to the proxy. Call it in the part `prepare` of an ability, so that no file of
 *   `cogwork.webFile` takes the host first.
 * @property {Record<string, import("node:http").RequestListener>} hosts Each fake host of `addHosts`.
 * @property {(provider: string) => ReadonlyArray<string>} hostsOf The names of the fake hosts of a provider.
 * @property {{ executablePath: string, args: string[], cwd: string, env: Record<string, string> }} launch
 *   The command that starts the built desktop app on the Data folder of the instance.
 * @property {() => Promise<void>} remove Removes the instance folder. Call it after the app stops.
 * @property {string} turn
 * @property {import("./fake-github.mjs").FakeGitHub} github
 * @property {import("./fake-network.mjs").FakeNetwork} network
 */

const makeHosts = (realHosts = []) => {
  const hosts = {};
  const providers = new Map();
  const hostsOf = (provider) => providers.get(provider) ?? [];
  const addHosts = (added, { provider }) => {
    const names = Object.keys(added);
    const taken = names.find(
      (name) => Object.hasOwn(hosts, name) || realHosts.some((host) => reachesHost(host, name)),
    );
    if (taken !== undefined) throw new Error(`The proxy of the instance has the host ${taken} already.`);
    Object.assign(hosts, added);
    providers.set(provider, [...hostsOf(provider), ...names]);
  };
  return { hosts, addHosts, hostsOf };
};

const isLink = (file) =>
  lstat(file).then(
    (found) => found.isSymbolicLink(),
    () => false,
  );

const crossesLink = async (folder, key) => {
  const parts = path.normalize(key).split("/");
  const files = parts.map((_part, index) => path.join(folder, ...parts.slice(0, index + 1)));
  return (await Promise.all(files.map(isLink))).includes(true);
};

const outsideFolder = {
  holds: (_folder, key) => path.isAbsolute(key) || key.split("/").includes(".."),
  reason: "A key is a path below the folder, and it has no `..`.",
};

const homeKeyRefusals = [
  outsideFolder,
  {
    // A write through the link changes the sign-in of the person.
    holds: crossesLink,
    reason: "In a live run, the fixture links that path to the sign-in of the person.",
  },
  {
    // The file system of macOS reads `.GitConfig` as the same file.
    holds: (_folder, key) => path.normalize(key).toLowerCase() === ".gitconfig",
    reason: "The fixture writes that file. Change it with Node after the start.",
  },
];

const writeTexts = async ({ option, folder, texts = {}, refusals }) => {
  for (const [key, text] of Object.entries(texts)) {
    for (const { holds, reason } of refusals) {
      if (await holds(folder, key))
        throw new Error(`The option \`${option}\` cannot have the key ${JSON.stringify(key)}. ${reason}`);
    }
    const file = path.join(folder, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
  }
};

const fillInstance = async (folder, live, options) => {
  const bin = path.join(folder, "bin");
  const home = path.join(folder, "home");
  const turn = path.join(folder, "turn.json");
  await mkdir(bin);
  await mkdir(home);
  // The Engine passes a Harness CLI only the variables that it allows, so the wrapper sets this one.
  await Promise.all(
    Object.entries(fakeClis).map(([name, cli]) =>
      name === live?.cli
        ? symlink(live.cliPath, path.join(bin, name))
        : writeExecutable(
            path.join(bin, name),
            `#!/bin/sh\nFAKE_HARNESS_TURN='${turn}' exec '${process.execPath}' '${path.join(repository, cli)}' "$@"\n`,
          ),
    ),
  );
  await Promise.all(
    (live?.signIn ?? []).map(async (entry) => {
      await mkdir(path.dirname(path.join(home, entry)), { recursive: true });
      await symlink(path.join(live.home, entry), path.join(home, entry));
    }),
  );
  // The Claude Code adapter of TanStack AI starts each turn with `node`.
  await symlink(process.execPath, path.join(bin, "node"));
  const display = Object.fromEntries(
    displayVariables.flatMap((name) => {
      const value = process.env[name];
      return value === undefined ? [] : [[name, value]];
    }),
  );
  const github = await makeFakeGitHub(folder, home);
  const { hosts, addHosts, hostsOf } = makeHosts(live?.hosts);
  addHosts({ "api.github.com": github.handle }, { provider: "github" });
  const instance = {
    folder,
    bin,
    home,
    dataFolder: path.join(folder, "data"),
    turn,
    github,
    path: [bin, "/usr/bin", "/bin", "/usr/sbin", "/sbin"],
    // An empty home has no login keychain on macOS. Playwright gives its own Chromium this switch.
    // With a trackpad, macOS draws a scroll bar over the content, and the content is then wider
    // than with a mouse and than on Linux. `-AppleShowScrollBars Always` gives one width.
    args: [desktop, "--use-mock-keychain", "-AppleShowScrollBars", "Always", "--lang=en-US"],
    env: {
      ...display,
      ...live?.variables,
      GITHUB_TOKEN: github.token,
      COGWORK_NODE: process.execPath,
      // Without this, the desktop app puts the PATH of a login shell before the PATH below, and a
      // real Harness CLI in that PATH comes before the fake one.
      COGWORK_SKIP_LOGIN_SHELL: "1",
      // The app shows a time in the time zone and the locale of the machine, and a picture must not
      // depend on them. The window takes its locale from `--lang`, and the daemon from these variables.
      TZ: "UTC",
      LANG: "en_US.UTF-8",
      LC_ALL: "en_US.UTF-8",
    },
    hosts,
    addHosts,
    hostsOf,
  };
  for (const ability of await loadAbilities(options.abilityFolder))
    await ability.prepare?.(instance, options);
  await writeTexts({
    option: "dataFiles",
    folder: instance.dataFolder,
    texts: options.dataFiles,
    refusals: [outsideFolder],
  });
  await writeTexts({
    option: "homeFiles",
    folder: instance.home,
    texts: options.homeFiles,
    refusals: homeKeyRefusals,
  });
  const executablePath = electronBinary();
  const network = await startFakeNetwork(path.join(folder, "network"), hosts, live?.hosts);
  return Object.assign(instance, {
    network,
    launch: {
      executablePath,
      args: [...instance.args, ...network.launchArguments],
      cwd: desktop,
      env: {
        ...instance.env,
        ...network.environment,
        COGWORK_HOME: instance.dataFolder,
        // `~/.agents`, the `gh` login, and the Git settings are in the home folder and not in the
        // Data folder. The test suites of Git and Cargo give each test its own `HOME` for the same reason.
        HOME: instance.home,
        PATH: instance.path.join(":"),
      },
    },
    remove: async () => {
      await network.close();
      await rm(folder, { recursive: true, force: true });
    },
  });
};

/**
 * Makes the folders of one instance: a new Data folder, a new home, and the fake Harness CLIs. Then
 * it runs the part `prepare` of each ability, and writes the files of `dataFiles` and `homeFiles`.
 *
 * @param {import("./live-harness.mjs").LiveHarness} [live]
 * @param {import("./start-cogwork.mjs").CogworkOptions} [options]
 * @returns {Promise<Instance>}
 */
export const prepareInstance = async (live, options = {}) => {
  await requireBuild();
  // A socket path has a limit of 103 bytes, and the temp folder of macOS uses 49 of them.
  const folder = await mkdtemp("/tmp/cogwork-scenario-");
  try {
    return await fillInstance(folder, live, options);
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
};
