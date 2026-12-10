import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { test as base } from "@playwright/test";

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
  await Promise.all(
    Object.entries(fakeClis).map(([name, cli]) =>
      writeExecutable(
        path.join(bin, name),
        `#!/bin/sh\nexec '${process.execPath}' '${path.join(repository, cli)}' "$@"\n`,
      ),
    ),
  );
  const display = Object.fromEntries(
    displayVariables.flatMap((name) => {
      const value = process.env[name];
      return value === undefined ? [] : [[name, value]];
    }),
  );
  return {
    root,
    environment: {
      ...display,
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
    await provide({ window, capture, dataFolder });
    // `prove` puts the pictures of the base and of the change with the same label in one row.
    await capture("end");
    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach("desktop log", { path: path.join(dataFolder, "cache/logs/main.log") });
    }
    await app.close();
    await rm(instance.root, { recursive: true, force: true });
  },
});

export { expect } from "@playwright/test";
