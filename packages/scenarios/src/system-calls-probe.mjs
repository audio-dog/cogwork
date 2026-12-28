import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";
import { promisify } from "node:util";

import { makeProgram } from "./system-calls.mjs";

const run = promisify(execFile);

const timeout = 30_000;

const stateOfTheMachine = path.join(import.meta.dirname, "state-of-the-machine.mjs");

/** What the test writes to the clipboard. `png` is a picture of one pixel. */
export const written = {
  text: "Cogwork [AS-2321] wrote this text",
  html: "<b>Cogwork [AS-2321] wrote this text</b>",
  png: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
};

/**
 * Reads the login items and the clipboard of the machine with a second Electron process.
 *
 * @param {import("@playwright/test").ElectronApplication} app
 * @returns {Promise<{ openAtLogin: boolean, clipboardHasWritten: boolean }>}
 */
export const readMachine = async (app) => {
  const electron = await app.evaluate(() => process.execPath);
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-machine-"));
  try {
    const { stdout } = await run(
      electron,
      [stateOfTheMachine, `--user-data-dir=${folder}`, JSON.stringify(written)],
      { timeout },
    );
    return JSON.parse(stdout.trim().split("\n").at(-1));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};

/** @param {import("@playwright/test").Page} window */
export const actInWindow = async (window) => {
  await window.evaluate(async (content) => {
    globalThis.open("https://example.com/");
    await navigator.clipboard.writeText(content);
  }, written.text);
  return window.evaluate(async () => {
    const { notifications } = globalThis.cogwork;
    const enabled = await notifications.enable();
    const request = { id: "probe", focus: "probe", title: "The title", body: "The body" };
    const synced = await notifications.sync([request]);
    return [enabled._tag, synced._tag];
  });
};

/** @param {import("@playwright/test").Page} window */
export const writeTextAndHtml = (window) =>
  window.evaluate(
    ({ text: plain, html }) =>
      navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([plain], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]),
    written,
  );

/** @param {import("@playwright/test").Page} window */
export const readPermissions = (window) =>
  window.evaluate(async () => [Notification.permission, await Notification.requestPermission()]);

/** @param {import("@playwright/test").ElectronApplication} app */
export const actInMainProcess = (app) =>
  app.evaluate(({ app: main, clipboard, nativeImage }, png) => {
    const before = main.getLoginItemSettings().openAtLogin;
    main.setBadgeCount(3);
    main.setLoginItemSettings({ openAtLogin: true });
    const picture = nativeImage.createFromBuffer(Buffer.from(png, "base64"));
    clipboard.writeImage(picture);
    return {
      openAtLogin: [before, main.getLoginItemSettings().openAtLogin],
      png: picture.toPNG().toString("base64"),
    };
  }, written.png);

/** @param {import("@playwright/test").ElectronApplication} app */
export const makeOtherCalls = (app) =>
  app.evaluate(async ({ clipboard, shell }, { text: plain, html }) => {
    const opened = await shell.openPath("/nonexistent/a file.md");
    shell.showItemInFolder("/nonexistent/a folder");
    clipboard.writeText(plain);
    clipboard.write({ text: plain, html });
    return opened;
  }, written);

/** @param {import("@playwright/test").ElectronApplication} app */
export const readOpenAtLogin = (app) =>
  app.evaluate(({ app: main }) => main.getLoginItemSettings().openAtLogin);

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {string} command
 * @param {ReadonlyArray<string>} args
 */
export const startProgram = (env, command, args) => {
  const child = spawn(command, args, { cwd: "/", env, stdio: ["ignore", "pipe", "inherit"], timeout });
  const ended = Promise.all([text(child.stdout), once(child, "exit")]).then(
    ([output, [exitCode, signal]]) => ({ output, exitCode, signal }),
  );
  return { child, ended };
};

/**
 * Starts `caffeinate` for a process that runs, and ends that process.
 *
 * @param {NodeJS.ProcessEnv} env
 * @param {() => Promise<void>} started
 */
export const runCaffeinateForProcess = async (env, started) => {
  const watched = spawn("sleep", ["30"], { stdio: "ignore" });
  const args = ["-i", "-w", String(watched.pid)];
  const { child, ended } = startProgram(env, "caffeinate", args);
  await started();
  const ranWithProcess = child.exitCode === null;
  watched.kill();
  return { args, ranWithProcess, ...(await ended) };
};

const work = `
export default async ([first]) => {
  console.log(first);
  process.exitCode = 3;
};
`;

/**
 * @param {import("./instance.mjs").Instance} instance
 */
export const makeProbePrograms = async (instance) => {
  const file = path.join(instance.folder, "probe-work.mjs");
  await writeFile(file, work);
  await makeProgram(instance, { name: "probe-editor", kind: "editor" });
  await makeProgram(instance, { name: "probe-work", work: file });
};
