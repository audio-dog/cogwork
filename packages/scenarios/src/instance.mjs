import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { makeFakeGitHub } from "./fake-github.mjs";
import { startFakeNetwork } from "./fake-network.mjs";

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

/**
 * @typedef {object} Instance
 * @property {string} dataFolder The Data folder of the instance.
 * @property {{ executablePath: string, args: string[], cwd: string, env: Record<string, string> }} launch
 *   The command that starts the built desktop app on the Data folder of the instance.
 * @property {() => Promise<void>} remove Removes the instance folder. Call it after the app stops.
 * @property {string} turn
 * @property {import("./fake-github.mjs").FakeGitHub} github
 * @property {import("./fake-network.mjs").FakeNetwork} network
 */

/**
 * Makes the folders of one instance: a new Data folder, an empty home, and the fake Harness CLIs.
 *
 * @param {import("./live-harness.mjs").LiveHarness} [live]
 * @returns {Promise<Instance>}
 */
export const prepareInstance = async (live) => {
  // A socket path has a limit of 103 bytes, and the temp folder of macOS uses 49 of them.
  const root = await mkdtemp("/tmp/cogwork-scenario-");
  const bin = path.join(root, "bin");
  const home = path.join(root, "home");
  const dataFolder = path.join(root, "data");
  const turn = path.join(root, "turn.json");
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
  const github = await makeFakeGitHub(root, home);
  const network = await startFakeNetwork(
    path.join(root, "network"),
    { "api.github.com": github.handle },
    live?.hosts,
  );
  return {
    dataFolder,
    turn,
    github,
    network,
    launch: {
      executablePath: electronBinary(),
      // An empty home has no login keychain on macOS. Playwright gives its own Chromium this switch.
      // With a trackpad, macOS draws a scroll bar over the content, and the content is then wider
      // than with a mouse and than on Linux. `-AppleShowScrollBars Always` gives one width.
      args: [desktop, "--use-mock-keychain", "-AppleShowScrollBars", "Always"],
      cwd: desktop,
      env: {
        ...display,
        ...network.environment,
        ...live?.variables,
        GITHUB_TOKEN: github.token,
        COGWORK_HOME: dataFolder,
        COGWORK_NODE: process.execPath,
        // Without this, the desktop app puts the PATH of a login shell before the PATH below, and a
        // real Harness CLI in that PATH comes before the fake one.
        COGWORK_SKIP_LOGIN_SHELL: "1",
        // `~/.agents`, the `gh` login, and the Git settings are in the home folder and not in the
        // Data folder. The test suites of Git and Cargo give each test its own `HOME` for the same reason.
        HOME: home,
        // The app shows a time in the time zone of the machine, and a picture must not depend on it.
        TZ: "UTC",
        PATH: [bin, "/usr/bin", "/bin", "/usr/sbin", "/sbin"].join(":"),
      },
    },
    remove: async () => {
      await network.close();
      await rm(root, { recursive: true, force: true });
    },
  };
};
