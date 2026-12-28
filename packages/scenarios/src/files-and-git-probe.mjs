import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const timeout = 30_000;

/** @param {string} file */
export const readText = (file) => readFile(file, "utf8");

/**
 * @param {string} file
 * @param {string} text
 */
export const writeText = async (file, text) => {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
};

/**
 * Starts a shell that writes its process ID into a file, as a command in a terminal does.
 *
 * @param {string} file
 */
export const startShell = async (file) => {
  await mkdir(path.dirname(file), { recursive: true });
  const shell = spawn("/bin/sh", ["-c", 'echo $$ > "$0" && echo written && read -r _', file], {
    stdio: ["pipe", "pipe", "inherit"],
    timeout,
  });
  await once(shell.stdout, "data", { signal: AbortSignal.timeout(timeout) });
  return {
    pid: shell.pid,
    end: async () => {
      const ended = once(shell, "exit", { signal: AbortSignal.timeout(timeout) });
      shell.stdin.end();
      await ended;
    },
  };
};

/** @param {number} id */
export const askForProcess = async (id) => process.kill(id, 0);

/**
 * Opens the page General of Settings, and waits until it has the stored preferences.
 *
 * @param {import("@playwright/test").Page} window
 */
export const closeToHideIsOn = async (window) => {
  await window.getByRole("button", { name: "Account" }).click();
  await window.getByRole("menuitem", { name: "Settings" }).click();
  await window.getByRole("link", { name: "General", exact: true }).click();
  return window.getByRole("switch", { name: "Close to hide", disabled: false }).isChecked();
};
