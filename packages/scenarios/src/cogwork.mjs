import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { test as base } from "@playwright/test";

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

const prepareInstance = async () => {
  // A socket path has a limit of 103 bytes, and the temp folder of macOS uses 49 of them.
  const root = await mkdtemp("/tmp/cogwork-scenario-");
  const bin = path.join(root, "bin");
  const home = path.join(root, "home");
  await mkdir(bin);
  await mkdir(home);
  const turn = path.join(root, "turn.json");
  // The Engine passes a Harness CLI only the variables that it allows, so the wrapper sets this one.
  await Promise.all(
    Object.entries(fakeClis).map(([name, cli]) =>
      writeExecutable(
        path.join(bin, name),
        `#!/bin/sh\nFAKE_HARNESS_TURN='${turn}' exec '${process.execPath}' '${path.join(repository, cli)}' "$@"\n`,
      ),
    ),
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
  const network = await startFakeNetwork(path.join(root, "network"), { "api.github.com": github.handle });
  return {
    root,
    turn,
    github,
    network,
    environment: {
      ...display,
      ...network.environment,
      GITHUB_TOKEN: github.token,
      COGWORK_HOME: path.join(root, "data"),
      COGWORK_NODE: process.execPath,
      // Without this, the desktop app puts the PATH of a login shell before the PATH below, and a
      // real Harness CLI in that PATH comes before the fake one.
      COGWORK_SKIP_LOGIN_SHELL: "1",
      // `~/.agents`, the `gh` login, and the Git settings are in the home folder and not in the
      // Data folder. The test suites of Git and Cargo give each test its own `HOME` for the same reason.
      HOME: home,
      PATH: [bin, "/usr/bin", "/bin", "/usr/sbin", "/sbin"].join(":"),
    },
  };
};

const electronBinary = () => createRequire(path.join(desktop, "package.json"))("electron");

/**
 * @typedef {object} Cogwork
 * @property {import("@playwright/test").Page} window The window of a desktop app that started on a
 *   new Data folder.
 * @property {(label: string) => Promise<void>} capture Saves a picture of the window. Each scenario
 *   gets a picture with the label `end` when it stops.
 * @property {string} dataFolder The Data folder of the instance.
 * @property {import("./fake-github.mjs").FakeGitHub} github
 * @property {(folder: string) => Promise<void>} chooseFolder Playwright cannot operate a native dialog.
 * @property {(turn: { result: object | null }) => Promise<void>} scriptTurn
 */

export const test = base.extend({
  /** @type {import("@playwright/test").TestFixture<Cogwork, import("@playwright/test").PlaywrightWorkerArgs>} */
  cogwork: async ({ playwright }, provide, testInfo) => {
    const instance = await prepareInstance();
    const app = await playwright._electron.launch({
      executablePath: electronBinary(),
      // An empty home has no login keychain on macOS. Playwright gives its own Chromium this switch.
      args: [desktop, "--use-mock-keychain"],
      cwd: desktop,
      env: instance.environment,
    });
    const window = await app.firstWindow();
    const capture = async (label) => {
      const file = testInfo.outputPath(`${label}.png`);
      await window.screenshot({ path: file });
      await testInfo.attach(label, { path: file, contentType: "image/png" });
    };
    const dataFolder = instance.environment.COGWORK_HOME;
    const chooseFolder = (folder) =>
      app.evaluate(({ dialog }, chosen) => {
        dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
      }, folder);
    const scriptTurn = (turn) => writeFile(instance.turn, JSON.stringify(turn));
    await provide({ window, capture, dataFolder, github: instance.github, chooseFolder, scriptTurn });
    // `prove` puts the pictures of the base and of the change with the same label in one row.
    await capture("end");
    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach("desktop log", { path: path.join(dataFolder, "cache/logs/main.log") });
      const network = testInfo.outputPath("network.json");
      await writeFile(
        network,
        JSON.stringify(
          { unanswered: instance.github.unanswered, refused: instance.network.refused },
          null,
          2,
        ),
      );
      await testInfo.attach("network", { path: network, contentType: "application/json" });
    }
    await app.close();
    await instance.network.close();
    await rm(instance.root, { recursive: true, force: true });
  },
});

export { expect } from "@playwright/test";
